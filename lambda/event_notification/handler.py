"""AWS Lambda 3: Operational Event Notification Handler (MediCloude).

Processes SQS event batches for:
- Appointment updates
- Lab report ready notifications
- Pharmacy low-stock alerts
- Hospital operational notifications

Implements:
- Event schema validation
- Idempotency deduplication
- SQS partial batch failure reporting (for retries and DLQ)
- Structured logging without exposing sensitive PHI
"""

import json
import logging
import os

logger = logging.getLogger("medicloude.lambda.events")
logger.setLevel(logging.INFO)

_PROCESSED_IDEMPOTENCY_KEYS: set[str] = set()

REQUIRED_FIELDS = {"event_type", "title", "message", "idempotency_key"}


def _persist_notification_locally(event_data: dict) -> str:
    """Persist operational event metadata when invoked locally inside a Django runtime."""
    user_id = event_data.get("user_id")
    if not user_id:
        return "SKIPPED_NO_USER"
    try:
        from django.conf import settings
        if not settings.configured:
            return "QUEUED_EXTERNAL"
        from apps.notifications.models import Notification

        idem_key = event_data["idempotency_key"]
        if Notification.objects.filter(idempotency_key=idem_key).exists():
            return "DUPLICATE_IGNORED"

        Notification.objects.create(
            hospital_id=event_data.get("hospital_id"),
            user_id=int(user_id),
            event_type=event_data["event_type"],
            title=event_data["title"][:200],
            message=event_data["message"],
            channel="LAMBDA_EVENT",
            delivery_status="DELIVERED",
            idempotency_key=idem_key,
            metadata_json=event_data.get("metadata") or {},
        )
        return "DELIVERED"
    except Exception as exc:
        logger.warning(json.dumps({"event": "local_persist_fallback", "error": type(exc).__name__}))
        return "PROCESSED_MEMORY"


def _process_single_event(event_data: dict) -> dict:
    missing = [f for f in REQUIRED_FIELDS if not event_data.get(f)]
    if missing:
        raise ValueError(f"Missing required event fields: {', '.join(missing)}")

    idem_key = str(event_data["idempotency_key"])
    if idem_key in _PROCESSED_IDEMPOTENCY_KEYS:
        logger.info(json.dumps({"event": "duplicate_event_skipped", "idempotency_key": idem_key}))
        return {"status": "DUPLICATE_IGNORED", "idempotency_key": idem_key}

    persist_status = _persist_notification_locally(event_data)
    _PROCESSED_IDEMPOTENCY_KEYS.add(idem_key)

    logger.info(
        json.dumps(
            {
                "event": "operational_event_processed",
                "event_type": event_data["event_type"],
                "hospital_id": event_data.get("hospital_id"),
                "idempotency_key": idem_key,
                "persist_status": persist_status,
            }
        )
    )
    return {"status": persist_status, "idempotency_key": idem_key}


def lambda_handler(event: dict, context) -> dict:
    records = event.get("Records")
    if records is None:
        res = _process_single_event(event)
        return {"statusCode": 200, **res}

    failures = []
    results = []
    for record in records:
        msg_id = record.get("messageId", "unknown")
        try:
            body = record.get("body", "{}")
            data = json.loads(body) if isinstance(body, str) else body
            results.append(_process_single_event(data))
        except Exception as exc:
            logger.error(json.dumps({"event": "sqs_record_failed", "messageId": msg_id, "error": str(exc)}))
            failures.append({"itemIdentifier": msg_id})

    return {
        "statusCode": 200 if not failures else 207,
        "processed": len(results),
        "results": results,
        "batchItemFailures": failures,
    }
