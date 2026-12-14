"""AWS Lambda 1: OTP Generation & Verification Handler (MediCloude).

Security rules:
- Never log raw OTP values.
- Store and compare OTPs using HMAC-SHA256 hashes.
- Enforce expiry, max attempts, and single-use invalidation.
"""

import hashlib
import hmac
import json
import logging
import os
import secrets
from datetime import datetime, timedelta, timezone

logger = logging.getLogger("medicloude.lambda.otp")
logger.setLevel(logging.INFO)

# In-memory fallback store for standalone Lambda unit tests; production uses RDS/DynamoDB state passed or backend API
_LOCAL_OTP_STORE: dict[str, dict] = {}


def _hash_otp(otp: str, target: str, salt: str) -> str:
    msg = f"{target.strip().lower()}:{otp.strip()}".encode("utf-8")
    return hmac.new(salt.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def _send_via_provider(channel: str, recipient: str, purpose: str) -> str:
    if channel == "SMS" and os.getenv("SNS_ENABLED", "false").lower() == "true":
        import boto3
        sns = boto3.client("sns", region_name=os.getenv("AWS_REGION", "ap-south-1"))
        sns.publish(
            PhoneNumber=recipient,
            Message=f"Your MediCloude verification code for {purpose} expires in 10 minutes.",
        )
        return "SNS_DISPATCHED"
    if channel == "EMAIL" and os.getenv("SES_ENABLED", "false").lower() == "true":
        import boto3
        ses = boto3.client("ses", region_name=os.getenv("AWS_REGION", "ap-south-1"))
        sender = os.getenv("AWS_SES_SENDER", "noreply@medicloude.local")
        ses.send_email(
            Source=sender,
            Destination={"ToAddresses": [recipient]},
            Message={
                "Subject": {"Data": "MediCloude Verification Code"},
                "Body": {"Text": {"Data": f"Your MediCloude verification code for {purpose} expires in 10 minutes."}},
            },
        )
        return "SES_DISPATCHED"
    return "SANDBOX_DISPATCHED"


def lambda_handler(event: dict, context) -> dict:
    action = event.get("action", "deliver")
    channel = event.get("channel", "EMAIL")
    purpose = event.get("purpose", "EMAIL_VERIFY")
    recipient = (event.get("recipient") or event.get("target") or "").strip().lower()
    salt = os.getenv("OTP_HMAC_SECRET", os.getenv("SECRET_KEY", "medicloude-lambda-otp"))

    if not recipient:
        return {"statusCode": 400, "status": "ERROR", "message": "recipient is required"}

    logger.info(
        json.dumps(
            {
                "event": "otp_lambda_invoked",
                "action": action,
                "channel": channel,
                "purpose": purpose,
                # Never log raw OTP or full PII
                "recipient_domain": recipient.split("@")[-1] if "@" in recipient else "phone",
            }
        )
    )

    if action == "generate":
        otp = "".join(str(secrets.randbelow(10)) for _ in range(6))
        ttl_minutes = int(event.get("ttl_minutes", 10))
        max_attempts = int(event.get("max_attempts", 5))
        key = f"{recipient}:{purpose}"
        _LOCAL_OTP_STORE[key] = {
            "otp_hash": _hash_otp(otp, recipient, salt),
            "expires_at": datetime.now(timezone.utc) + timedelta(minutes=ttl_minutes),
            "attempts": 0,
            "max_attempts": max_attempts,
            "used": False,
        }
        delivery_status = _send_via_provider(channel, recipient, purpose)
        response = {
            "statusCode": 200,
            "status": "GENERATED",
            "delivery_status": delivery_status,
            "expires_in_seconds": ttl_minutes * 60,
        }
        env_mode = os.getenv("DJANGO_ENV", os.getenv("FLASK_ENV", "development")).lower()
        if env_mode != "production" and event.get("return_test_otp"):
            response["test_otp"] = otp
        return response

    if action == "verify":
        candidate_otp = str(event.get("otp_code", "")).strip()
        key = f"{recipient}:{purpose}"
        record = _LOCAL_OTP_STORE.get(key)
        if not record:
            return {"statusCode": 400, "status": "FAILED", "verified": False, "reason": "OTP_NOT_FOUND"}
        if record["used"]:
            return {"statusCode": 400, "status": "FAILED", "verified": False, "reason": "OTP_ALREADY_USED"}
        if datetime.now(timezone.utc) > record["expires_at"]:
            record["used"] = True
            return {"statusCode": 400, "status": "FAILED", "verified": False, "reason": "OTP_EXPIRED"}
        if record["attempts"] >= record["max_attempts"]:
            record["used"] = True
            return {"statusCode": 429, "status": "FAILED", "verified": False, "reason": "MAX_ATTEMPTS_EXCEEDED"}

        expected_hash = record["otp_hash"]
        actual_hash = _hash_otp(candidate_otp, recipient, salt)
        if not hmac.compare_digest(expected_hash, actual_hash):
            record["attempts"] += 1
            return {"statusCode": 400, "status": "FAILED", "verified": False, "reason": "OTP_MISMATCH"}

        record["used"] = True
        return {"statusCode": 200, "status": "VERIFIED", "verified": True}

    delivery_status = _send_via_provider(channel, recipient, purpose)
    return {
        "statusCode": 200,
        "status": "DELIVERED",
        "delivery_status": delivery_status,
        "channel": channel,
        "purpose": purpose,
    }
