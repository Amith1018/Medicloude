# MediCloude System & AWS Architecture

## High-Level Architecture (AWS `ap-south-1`)

```
[Browser / Client]
       │
       ├──► Amazon CloudFront ──► Amazon S3 (Static React Vite Build)
       │
       └──► Application Load Balancer (HTTPS)
                   │
                   ▼
         EC2 Ubuntu Auto Scaling Group (VPC Private Subnets)
           ├── Nginx Reverse Proxy (:80)
           └── Gunicorn + Django 5 REST API (:8000 /api/v1/*)
                   │
                   ├──► Amazon RDS MySQL 8 (medicloude_db)
                   ├──► Amazon S3 Private Bucket (Encrypted Medical Documents)
                   ├──► AWS Secrets Manager (Production DB & JWT Secrets)
                   └──► Direct Boto3 Invocation ──► AWS Lambda
                                                      ├── medicloude-otp
                                                      ├── medicloude-email-notification (SES)
                                                      └── medicloude-event-notification
```

## Django Application Structure (`backend/`)

1. **`config/`:** Django settings (MySQL/SQLite, DRF, Simple JWT, CORS, WhiteNoise, Secrets Manager), root `urls.py`, `wsgi.py`, `asgi.py`.
2. **`common/`:** `MediCloudeJWTAuthentication`, `SecurityHeadersMiddleware`, `require_roles` & `IsSuperAdmin` permissions, `MediCloudePagination`, centralized `custom_exception_handler`, `DocumentStorageService`, and direct `LambdaDispatcher`.
3. **`apps/`:** 13 modular Django applications (`accounts`, `hospitals`, `departments`, `doctors`, `patients`, `appointments`, `admissions`, `laboratory`, `pharmacy`, `prescriptions`, `billing`, `notifications`, `analytics`).

## Direct Lambda Workflow (No SQS)

Django invokes the three Lambda functions directly via `boto3.client("lambda").invoke(...)` (using the EC2 IAM instance role in production, or sibling `lambda/<name>/handler.py` locally):
1. `lambda/otp/handler.py` — OTP delivery and verification logic.
2. `lambda/email_notification/handler.py` — Transactional email templates via Amazon SES.
3. `lambda/event_notification/handler.py` — Operational event validation, idempotency, and structured notification logging.
