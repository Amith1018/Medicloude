# MediCloude – Intelligent Hospital Operations Platform

MediCloude is a centralized, multi-tenant healthcare operations SaaS platform enabling multiple independent hospitals to manage clinical workflows, appointments, inpatient beds, laboratory diagnostics, pharmacy inventory, billing, and compliance audit telemetry from a unified platform.

---

## Technology Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Radix UI / shadcn-style primitives, Lucide React, React Router DOM, Axios, TanStack Query, React Hook Form, Zod, Recharts
- **Backend:** Python, Django 5.2, Django REST Framework, Simple JWT, Django CORS Headers, Django Filter, Argon2id, Gunicorn, WhiteNoise
- **Database:** MySQL 8.0 (`medicloude_db`) / Amazon RDS MySQL via Django ORM + PyMySQL (with SQLite supported for isolated local dev/test sandboxes)
- **AWS Architecture (`ap-south-1` – Mumbai):** EC2 Ubuntu + Nginx + Gunicorn, Application Load Balancer (ALB), Auto Scaling Group, Amazon RDS MySQL, Amazon S3 + CloudFront, AWS Lambda (3 functions invoked directly via Boto3: `otp`, `email_notification`, `event_notification`), IAM, CloudWatch, AWS Secrets Manager

---

## Local Development Setup

### 1. Database Setup (MySQL 8)
```sql
CREATE DATABASE medicloude_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'medicloude_user'@'localhost' IDENTIFIED BY '<strong-password>';
GRANT ALL PRIVILEGES ON medicloude_db.* TO 'medicloude_user'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Backend Setup (Django + DRF)
```bash
cd medicloude/backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
# Edit .env with MySQL credentials or DB_ENGINE=sqlite for quick local sandbox
python manage.py migrate
python manage.py seed_dev   # Development/testing seed data only
python manage.py runserver 0.0.0.0:5000
```

### 3. Frontend Setup
```bash
cd medicloude/frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

---

## Testing & Verification

### Django Backend Checks & Tests
```bash
cd medicloude/backend
python manage.py check
python manage.py makemigrations --check
python manage.py migrate --check
python manage.py test tests -v 2
```

### Frontend Lint, Unit Tests & Production Build
```bash
cd medicloude/frontend
npm run lint
npm test
npm run build
```

---

## Documentation Index

- [System & AWS Architecture](docs/architecture.md)
- [Database Design](docs/database_design.md)
- [API Documentation](docs/api_documentation.md)
- [User Roles & Permissions](docs/user_roles.md)
- [Security Architecture](docs/security.md)
- [AWS Deployment Guide](docs/deployment_guide.md)
