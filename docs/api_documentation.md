# MediCloude REST API Documentation (Django REST Framework)

Base URL: `/api/v1/`

Authentication: `Authorization: Bearer <access_token>`. Multi-hospital members may pass `X-Hospital-Id: <hospital_id>` or call `POST /api/v1/auth/switch-hospital/`.

## Health & Admin
- `GET /health/` — Service liveness check (`200 OK`)
- `GET /ready/` — Database connectivity check (`200 OK` / `503`)
- `GET /admin/` — Django Admin panel

## Authentication & Users (`/api/v1/auth/`, `/api/v1/users/`)
- `GET /api/v1/auth/public-hospitals/` — Active hospitals list for patient signup
- `POST /api/v1/auth/register/` — Self-register patient account & trigger email OTP
- `POST /api/v1/auth/login/` — Authenticate & issue JWT access + refresh tokens
- `POST /api/v1/auth/token/refresh/` — Rotate refresh token & blacklist prior token
- `POST /api/v1/auth/logout/` — Revoke active session & blacklist refresh token
- `GET /api/v1/auth/me/` — Current user profile, active role, and hospital memberships
- `POST /api/v1/auth/switch-hospital/` — Switch active hospital context
- `POST /api/v1/auth/otp/send/` | `POST /api/v1/auth/verify-otp/` | `POST /api/v1/auth/verify-email/`
- `POST /api/v1/auth/forgot-password/` | `POST /api/v1/auth/reset-password/`
- `POST /api/v1/auth/invitations/accept/` — Accept single-use staff invitation
- `GET /api/v1/auth/sessions/` — View session history
- `GET /api/v1/users/` | `GET|POST /api/v1/users/invitations/` | `PATCH /api/v1/users/{id}/status/`

## Hospitals & Departments
- `GET|POST /api/v1/hospitals/` | `GET|PATCH|DELETE /api/v1/hospitals/{id}/` (`SUPER_ADMIN`)
- `PATCH /api/v1/hospitals/{id}/status/` | `PATCH /api/v1/hospitals/{id}/subscription/` (`SUPER_ADMIN`)
- `GET /api/v1/hospitals/current/` | `PUT|PATCH /api/v1/hospitals/current/settings/` (`HOSPITAL_ADMIN`)
- `GET|PUT /api/v1/hospitals/platform/settings/` (`SUPER_ADMIN`)
- `GET|POST /api/v1/departments/` | `PUT|PATCH|DELETE /api/v1/departments/{id}/`

## Doctors, Patients & Appointments
- `GET|POST /api/v1/doctors/` | `GET|PUT|PATCH /api/v1/doctors/{id}/` | `GET|POST /api/v1/doctors/{id}/schedules/`
- `GET|POST /api/v1/patients/` | `GET|PUT|PATCH|DELETE /api/v1/patients/{id}/`
- `GET|PUT /api/v1/patients/me/` | `POST /api/v1/patients/me/link-hospital/`
- `POST /api/v1/patients/{id}/share-consent/` | `GET /api/v1/patients/{id}/shared-summary/`
- `GET|POST /api/v1/appointments/` | `GET|PATCH|DELETE /api/v1/appointments/{id}/`
- `GET /api/v1/appointments/availability/` | `PATCH /api/v1/appointments/{id}/status/` | `PATCH /api/v1/appointments/{id}/reschedule/` | `GET|POST|PUT /api/v1/appointments/{id}/consultation/`

## Admissions, Laboratory, Pharmacy, Billing, Ops
- `GET|POST /api/v1/beds/` | `PATCH /api/v1/beds/{id}/status/` | `GET|POST /api/v1/admissions/` | `POST /api/v1/admissions/{id}/discharge/`
- `GET|POST /api/v1/laboratory/tests/` | `PATCH /api/v1/laboratory/tests/{id}/sample-status/` | `POST|PUT /api/v1/laboratory/tests/{id}/report/`
- `GET|POST /api/v1/pharmacy/medicines/` | `PUT|PATCH /api/v1/pharmacy/medicines/{id}/` | `GET /api/v1/pharmacy/dispensing-records/`
- `GET|POST /api/v1/prescriptions/` | `PUT|PATCH /api/v1/prescriptions/{id}/` | `POST /api/v1/prescriptions/{id}/dispense/`
- `GET|POST /api/v1/billing/invoices/` | `GET|POST /api/v1/payments/`
- `GET /api/v1/notifications/` | `PATCH /api/v1/notifications/{id}/read/` | `PATCH /api/v1/notifications/read-all/`
- `GET /api/v1/analytics/platform/` | `GET /api/v1/analytics/hospital/` | `GET /api/v1/audit-logs/`
- `GET /api/v1/documents/` | `POST /api/v1/documents/upload/` | `GET /api/v1/documents/{id}/download-url/`
