import hashlib
import hmac
import importlib.util
import json
import logging
import os
import secrets
import uuid
from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.utils import timezone
from django.utils.text import get_valid_filename
from rest_framework.response import Response

logger = logging.getLogger("medicloude.aws")

SENSITIVE_KEYS = {
    "password",
    "password_hash",
    "otp",
    "otp_code",
    "token",
    "accept_url",
    "access_token",
    "refresh_token",
    "secret",
    "clinical_notes",
    "diagnosis",
    "allergies",
    "chronic_conditions",
    "result_summary",
}


def api_success(data=None, message="Success", status_code=200, meta=None):
    body = {"success": True, "message": message, "data": data}
    if meta is not None:
        body["meta"] = meta
    return Response(body, status=status_code)


def api_error(message="An error occurred", status_code=400, errors=None, code=None):
    body = {"success": False, "message": message}
    if code:
        body["code"] = code
    if errors is not None:
        body["errors"] = errors
    return Response(body, status=status_code)


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_secure_token(nbytes: int = 32) -> str:
    return secrets.token_urlsafe(nbytes)


def generate_numeric_otp(length: int = 6) -> str:
    return "".join(str(secrets.randbelow(10)) for _ in range(length))


def hash_otp(otp: str, target: str) -> str:
    salt = settings.SECRET_KEY.encode("utf-8")
    msg = f"{target.strip().lower()}:{otp.strip()}".encode("utf-8")
    return hmac.new(salt, msg, hashlib.sha256).hexdigest()


def verify_otp_hash(otp: str, target: str, stored_hash: str) -> bool:
    return hmac.compare_digest(hash_otp(otp, target), stored_hash)


def future_utc(minutes: int = 0, hours: int = 0, days: int = 0):
    return timezone.now() + timedelta(minutes=minutes, hours=hours, days=days)


def redact_sensitive(payload):
    if isinstance(payload, dict):
        return {
            k: ("[REDACTED]" if k.lower() in SENSITIVE_KEYS else redact_sensitive(v))
            for k, v in payload.items()
        }
    if isinstance(payload, list):
        return [redact_sensitive(v) for v in payload]
    return payload


class DocumentStorageService:
    """Private Amazon S3 document storage with AES256 encryption & local fallback."""

    @staticmethod
    def upload_document(uploaded_file, hospital_id: int, category: str, patient_id: int | None = None) -> dict:
        filename = get_valid_filename(getattr(uploaded_file, "name", "document.bin"))
        if "." not in filename:
            raise ValueError("Unsupported file type: missing extension")
        ext = filename.rsplit(".", 1)[1].lower()
        if ext not in settings.ALLOWED_UPLOAD_EXTENSIONS:
            raise ValueError("Unsupported file type. Allowed: pdf, png, jpg, jpeg, doc, docx, txt")

        data = uploaded_file.read()
        size_bytes = len(data)
        if size_bytes == 0:
            raise ValueError("Uploaded file is empty")
        if size_bytes > settings.MAX_UPLOAD_BYTES:
            raise ValueError("Uploaded file exceeds 16 MB limit")

        content_type = getattr(uploaded_file, "content_type", None) or "application/octet-stream"
        patient_segment = f"patient-{patient_id}" if patient_id else "general"
        s3_key = f"hospitals/{hospital_id}/{category.lower()}/{patient_segment}/{uuid.uuid4().hex}_{filename}"

        if settings.S3_BUCKET_NAME:
            import boto3
            s3 = boto3.client("s3", region_name=settings.AWS_REGION)
            s3.put_object(
                Bucket=settings.S3_BUCKET_NAME,
                Key=s3_key,
                Body=data,
                ContentType=content_type,
                ServerSideEncryption="AES256",
            )
            backend = "S3"
        else:
            local_root = Path(settings.MEDIA_ROOT)
            target_path = local_root / s3_key
            target_path.parent.mkdir(parents=True, exist_ok=True)
            target_path.write_bytes(data)
            backend = "LOCAL"

        return {
            "s3_key": s3_key,
            "filename": filename,
            "content_type": content_type,
            "size_bytes": size_bytes,
            "storage_backend": backend,
        }

    @staticmethod
    def generate_download_url(document_record, expires_in: int = 300) -> dict:
        if document_record.storage_backend == "S3" and settings.S3_BUCKET_NAME:
            import boto3
            s3 = boto3.client("s3", region_name=settings.AWS_REGION)
            url = s3.generate_presigned_url(
                "get_object",
                Params={"Bucket": settings.S3_BUCKET_NAME, "Key": document_record.s3_key},
                ExpiresIn=expires_in,
            )
            return {"url": url, "expires_in": expires_in, "backend": "S3"}
        return {
            "url": f"/api/v1/documents/{document_record.id}/content/",
            "expires_in": expires_in,
            "backend": "LOCAL",
        }

    @staticmethod
    def read_local_file(s3_key: str) -> bytes:
        local_root = Path(settings.MEDIA_ROOT).resolve()
        target_path = (local_root / s3_key).resolve()
        if not str(target_path).startswith(str(local_root)) or not target_path.exists():
            raise FileNotFoundError("Document file not found")
        return target_path.read_bytes()


class LambdaDispatcher:
    """Invokes the three AWS Lambda functions directly via Boto3 (no SQS) or local module fallback."""

    _LAMBDA_ROOT = settings.PROJECT_ROOT / "lambda"

    @classmethod
    def invoke(cls, folder_name: str, function_name: str, payload: dict) -> dict:
        logger.info(json.dumps({"event": "lambda_invoke", "function": folder_name, "payload": redact_sensitive(payload)}))
        if settings.AWS_LAMBDA_ENABLED:
            try:
                import boto3
                client = boto3.client("lambda", region_name=settings.AWS_REGION)
                resp = client.invoke(
                    FunctionName=function_name,
                    InvocationType="RequestResponse",
                    Payload=json.dumps(payload).encode("utf-8"),
                )
                raw = resp["Payload"].read().decode("utf-8")
                return json.loads(raw) if raw else {"status": "INVOKED"}
            except Exception as exc:
                logger.error(json.dumps({"event": "lambda_invoke_error", "function": folder_name, "error": type(exc).__name__}))
                return {"status": "LAMBDA_ERROR", "error": type(exc).__name__}

        handler_path = cls._LAMBDA_ROOT / folder_name / "handler.py"
        if not handler_path.exists():
            return {"status": "SKIPPED", "reason": f"Missing {folder_name}/handler.py"}
        spec = importlib.util.spec_from_file_location(f"lambda_{folder_name}", str(handler_path))
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module.lambda_handler(payload, None)

    @classmethod
    def send_otp(cls, channel: str, recipient: str, purpose: str) -> dict:
        return cls.invoke(
            "otp",
            settings.AWS_LAMBDA_OTP_NAME,
            {"action": "deliver", "channel": channel, "recipient": recipient, "purpose": purpose},
        )

    @classmethod
    def send_email(cls, template: str, recipient: str, subject: str, variables: dict) -> dict:
        payload = {"template": template, "recipient": recipient, "subject": subject, "variables": variables}
        if not settings.AWS_LAMBDA_ENABLED and getattr(settings, "SMTP_ENABLED", False) and getattr(settings, "EMAIL_HOST", ""):
            from django.core.mail import EmailMultiAlternatives
            from common.email_templates import render_medicloude_email

            logger.info(json.dumps({"event": "smtp_email_dispatch", "payload": redact_sensitive(payload)}))
            try:
                text_body, html_body = render_medicloude_email(template, subject, variables)
                msg = EmailMultiAlternatives(
                    subject=subject,
                    body=text_body,
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    to=[recipient],
                )
                msg.attach_alternative(html_body, "text/html")
                msg.send(fail_silently=False)
                recipient_domain = recipient.split("@")[-1] if "@" in recipient else "unknown"
                logger.info(
                    json.dumps(
                        {
                            "event": "email_sent_smtp",
                            "template": template,
                            "delivery_mode": "SMTP",
                            "recipient_domain": recipient_domain,
                        }
                    )
                )
                return {"status": "SENT", "delivery_mode": "SMTP", "template": template}
            except Exception as exc:
                logger.error(
                    json.dumps(
                        {
                            "event": "smtp_send_error",
                            "template": template,
                            "error": type(exc).__name__,
                        }
                    )
                )
                return {"status": "SMTP_ERROR", "error": type(exc).__name__, "template": template}

        return cls.invoke(
            "email_notification",
            settings.AWS_LAMBDA_EMAIL_NAME,
            payload,
        )

    @classmethod
    def send_operational_event(
        cls,
        event_type: str,
        hospital_id: int | None,
        user_id: int | None,
        title: str,
        message: str,
        idempotency_key: str,
        metadata: dict | None = None,
    ) -> dict:
        from apps.notifications.models import Notification

        # Persist in-app notification idempotently in Django DB and invoke Lambda 3 directly
        if user_id and not Notification.objects.filter(idempotency_key=idempotency_key).exists():
            Notification.objects.create(
                hospital_id=hospital_id,
                user_id=user_id,
                event_type=event_type,
                title=title[:200],
                message=message,
                channel="LAMBDA_EVENT",
                delivery_status="DELIVERED",
                idempotency_key=idempotency_key,
                metadata_json=metadata or {},
            )

        return cls.invoke(
            "event_notification",
            settings.AWS_LAMBDA_EVENT_NAME,
            {
                "event_type": event_type,
                "hospital_id": hospital_id,
                "user_id": user_id,
                "title": title,
                "message": message,
                "idempotency_key": idempotency_key,
                "metadata": metadata or {},
            },
        )
