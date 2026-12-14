"""AWS Lambda 2: Email Notification Handler (MediCloude).

Handles transactional emails via Amazon SES (or sandbox mode when SES is not configured):
- appointment_confirmation
- appointment_cancellation
- password_reset
- staff_invitation
- otp_verification / registration_verification
"""

import json
import logging
import os

logger = logging.getLogger("medicloude.lambda.email")
logger.setLevel(logging.INFO)

SUPPORTED_TEMPLATES = {
    "appointment_confirmation",
    "appointment_cancellation",
    "password_reset",
    "staff_invitation",
    "otp_verification",
    "registration_verification",
}


def _render_body(template: str, variables: dict) -> str:
    if template == "appointment_confirmation":
        return (
            f"Hello {variables.get('patient_name', 'Patient')},\n\n"
            f"Your appointment with {variables.get('doctor_name', 'your doctor')} is confirmed for "
            f"{variables.get('appointment_date', '')} at {variables.get('start_time', '')}.\n\n"
            "— MediCloude Operations"
        )
    if template == "appointment_cancellation":
        return (
            f"Hello {variables.get('patient_name', 'Patient')},\n\n"
            f"Your appointment on {variables.get('appointment_date', '')} has been cancelled. "
            f"Reason: {variables.get('reason', 'Clinic update')}.\n\n"
            "— MediCloude Operations"
        )
    if template == "staff_invitation":
        return (
            f"Hello {variables.get('full_name', '')},\n\n"
            f"You have been invited to join {variables.get('hospital_name', 'Hospital')} as "
            f"{variables.get('role', 'Staff')}.\n"
            f"Accept your invitation here: {variables.get('accept_url', '')}\n\n"
            "— MediCloude Operations"
        )
    if template == "password_reset":
        otp_code = variables.get("otp_code")
        code_line = f"Your password reset code is: {otp_code}\n" if otp_code else ""
        return (
            f"Hello,\n\nWe received a request to reset your MediCloude password.\n{code_line}"
            f"Use your verification code within {variables.get('expires_minutes', 10)} minutes.\n\n— MediCloude Security"
        )
    otp_code = variables.get("otp_code")
    code_line = f"Your verification code is: {otp_code}\n" if otp_code else ""
    return (
        f"Hello,\n\nYour MediCloude verification request ({variables.get('purpose', 'verification')}) "
        f"has been processed.\n{code_line}This code expires in {variables.get('expires_minutes', 10)} minutes.\n\n— MediCloude Security"
    )


def _send_email_payload(payload: dict) -> dict:
    template = payload.get("template", "registration_verification")
    if template not in SUPPORTED_TEMPLATES:
        raise ValueError(f"Unsupported email template: {template}")

    recipient = payload.get("recipient")
    subject = payload.get("subject", "MediCloude Notification")
    variables = payload.get("variables") or {}
    if not recipient:
        raise ValueError("recipient is required")

    body_text = _render_body(template, variables)
    sender = os.getenv("DEFAULT_FROM_EMAIL") or os.getenv("MAIL_DEFAULT_SENDER") or os.getenv("AWS_SES_SENDER", "")
    ses_enabled = os.getenv("SES_ENABLED", "false").lower() == "true"
    smtp_enabled = os.getenv("SMTP_ENABLED", "false").lower() == "true"
    smtp_host = os.getenv("EMAIL_HOST") or os.getenv("MAIL_SERVER", "")

    if ses_enabled and sender:
        import boto3
        ses = boto3.client("ses", region_name=os.getenv("AWS_REGION", "ap-south-1"))
        resp = ses.send_email(
            Source=sender,
            Destination={"ToAddresses": [recipient]},
            Message={
                "Subject": {"Data": subject},
                "Body": {"Text": {"Data": body_text}},
            },
        )
        delivery_mode = "AWS_SES"
        message_id = resp.get("MessageId")
    elif smtp_enabled and smtp_host:
        import smtplib
        from email.message import EmailMessage

        user = os.getenv("EMAIL_HOST_USER") or os.getenv("MAIL_USERNAME", "")
        password = os.getenv("EMAIL_HOST_PASSWORD") or os.getenv("MAIL_PASSWORD", "")

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = sender or user or "noreply@medicloude.local"
        msg["To"] = recipient
        msg.set_content(body_text)

        port = int(os.getenv("EMAIL_PORT") or os.getenv("MAIL_PORT", "587"))
        use_ssl = (os.getenv("EMAIL_USE_SSL") or os.getenv("MAIL_USE_SSL", "false")).lower() == "true"
        use_tls = False if use_ssl else (os.getenv("EMAIL_USE_TLS") or os.getenv("MAIL_USE_TLS", "true")).lower() == "true"
        timeout = int(os.getenv("EMAIL_TIMEOUT", "10"))

        if use_ssl:
            with smtplib.SMTP_SSL(smtp_host, port, timeout=timeout) as server:
                if user and password:
                    server.login(user, password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(smtp_host, port, timeout=timeout) as server:
                if use_tls:
                    server.starttls()
                if user and password:
                    server.login(user, password)
                server.send_message(msg)

        delivery_mode = "SMTP"
        message_id = f"smtp-{template}"
    else:
        delivery_mode = "SANDBOX_LOG"
        message_id = f"sandbox-{template}"

    logger.info(
        json.dumps(
            {
                "event": "email_processed",
                "template": template,
                "delivery_mode": delivery_mode,
                "message_id": message_id,
            }
        )
    )
    return {"status": "SENT", "delivery_mode": delivery_mode, "message_id": message_id, "template": template}


def lambda_handler(event: dict, context) -> dict:
    if "Records" in event:
        failures = []
        processed = 0
        for record in event["Records"]:
            try:
                body = json.loads(record.get("body", "{}"))
                _send_email_payload(body)
                processed += 1
            except Exception as exc:
                logger.error(json.dumps({"event": "email_record_failed", "error": str(exc)}))
                if record.get("messageId"):
                    failures.append({"itemIdentifier": record["messageId"]})
        return {"processed": processed, "batchItemFailures": failures}

    result = _send_email_payload(event)
    return {"statusCode": 200, **result}
