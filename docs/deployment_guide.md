# MediCloude AWS Deployment Guide (`ap-south-1` – Mumbai)

This guide documents AWS resource configuration and deployment for the Django + React MediCloude stack in `ap-south-1`.

---

## 1. VPC & Networking
- Provision a VPC in `ap-south-1` with 2 Public Subnets (ALB) and 2 Private Subnets (EC2 Ubuntu Auto Scaling Group & Amazon RDS MySQL).
- Security Groups:
  - **ALB SG:** Allow HTTPS (`443`) / HTTP (`80`) from `0.0.0.0/0`.
  - **EC2 SG:** Allow HTTP (`80`) from ALB SG only.
  - **RDS SG:** Allow MySQL (`3306`) from EC2 SG only.

## 2. Amazon RDS (MySQL 8)
- Create an RDS MySQL 8.0 instance (`medicloude_db`) in Private Subnets with encryption at rest enabled.
- Run Django migrations (`python manage.py migrate`) from EC2 once environment variables or Secrets Manager are configured.

## 3. AWS Secrets Manager
- Create secret `medicloude/production/config` in `ap-south-1` containing:
  - `SECRET_KEY`
  - `JWT_SECRET_KEY`
  - `DB_ENGINE`: `mysql`
  - `DB_NAME`: `medicloude_db`
  - `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`

## 4. Amazon S3 & CloudFront
- **Private Documents Bucket (`medicloude-documents-ap-south-1`):** Block all public access; enable `AES256` default encryption.
- **Frontend Bucket + CloudFront:** Build `frontend/` (`npm run build` with `VITE_API_BASE_URL=https://api.yourdomain.com/api/v1`) and sync `dist/` to the frontend S3 bucket behind CloudFront.

## 5. Three AWS Lambda Functions (Direct Invocation via Boto3)
Deploy the three functions under `lambda/`:
1. `medicloude-otp` (`lambda/otp/handler.py`)
2. `medicloude-email-notification` (`lambda/email_notification/handler.py`) — verify sender domain/email in Amazon SES (`ap-south-1`).
3. `medicloude-event-notification` (`lambda/event_notification/handler.py`)

Set `AWS_LAMBDA_ENABLED=true` on EC2 so Django invokes these functions directly through Boto3 using the EC2 IAM instance profile.

## 6. EC2 Ubuntu Backend Deployment (Gunicorn + Nginx)
Attach an IAM Role to the EC2 instances granting least-privilege access to:
- `secretsmanager:GetSecretValue` on `medicloude/production/config`
- `s3:PutObject`, `s3:GetObject` on the private documents bucket
- `lambda:InvokeFunction` on `medicloude-otp`, `medicloude-email-notification`, and `medicloude-event-notification`
- `logs:CreateLogStream`, `logs:PutLogEvents` for CloudWatch Logs

Deploy using `deployment/appspec.yml`, `deployment/nginx.conf`, `deployment/gunicorn.service`, and `deployment/scripts/*`.
Point the ALB health check to `/health/` (`200 OK`).

Bootstrap the first Super Admin securely:
```bash
cd /opt/medicloude/backend
DJANGO_ENV=production .venv/bin/python manage.py bootstrap_super_admin --email admin@yourdomain.com --password '<strong-password>'
```
