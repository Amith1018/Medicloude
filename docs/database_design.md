# MediCloude Database Design (`medicloude_db`)

## Core Tables

| Table | Purpose | Tenant Isolation |
|---|---|---|
| `hospitals` | Registered hospital tenants & subscription plans | Root tenant table |
| `users` | Global user identities (Argon2id password hashes) | Linked via `hospital_memberships` |
| `hospital_memberships` | Maps users to hospitals and their role | `hospital_id` + `user_id` unique |
| `departments` | Hospital departments | `hospital_id`, composite `(id, hospital_id)` |
| `doctors` | Physician profiles & fees | `hospital_id`, composite `(id, hospital_id)` |
| `doctor_schedules` | Weekly consultation slots | `hospital_id`, `doctor_id` |
| `patients` | Global patient demographics & MRN | Linked via `patient_hospital_links` |
| `patient_hospital_links` | Verified patient-hospital associations | `hospital_id` + `patient_id` unique |
| `patient_sharing_consents` | Explicit cross-hospital clinical sharing consent | `source_hospital_id` -> `target_hospital_id` |
| `appointments` | Outpatient bookings | Composite FK `(doctor_id, hospital_id)` |
| `consultations` | Confidential clinical notes & diagnosis | `hospital_id`, `appointment_id` |
| `beds` | Hospital beds & rates | `hospital_id`, composite `(id, hospital_id)` |
| `admissions` | Inpatient admissions & discharge summaries | Composite FK `(bed_id, hospital_id)` |
| `lab_tests` | Diagnostic lab orders | `hospital_id`, `patient_id` |
| `lab_reports` | Lab findings & S3 report keys | `hospital_id`, `lab_test_id` |
| `medicines` | Pharmacy SKU inventory & expiry | `hospital_id`, unique `(hospital_id, sku)` |
| `prescriptions` | Doctor-authored prescriptions | `hospital_id`, `patient_id` |
| `prescription_items` | Prescribed drugs & dispensed quantities | `hospital_id`, `prescription_id` |
| `dispensing_records` | Pharmacist dispensing audit trail | `hospital_id`, `prescription_id` |
| `invoices` & `invoice_items` | Patient billing & line items | `hospital_id`, unique `(hospital_id, invoice_number)` |
| `payments` | Sandbox payment records & receipts | Composite FK `(invoice_id, hospital_id)` |
| `notifications` | In-app & SQS event notifications | `idempotency_key` unique |
| `audit_logs` | Immutable action & compliance log | `hospital_id`, `actor_user_id` |
| `document_records` | Private S3 object metadata | `hospital_id`, `s3_key` unique |
| `role_permissions` | RBAC permission catalog | Role-scoped |
| `user_sessions` | Active JWT / refresh token session tracking | `jti` & `refresh_jti` unique |
| `invitations` | Single-use expiring staff invitations | `hospital_id`, `token_hash` unique |
| `otp_verifications` | HMAC-SHA256 hashed OTP records | `target`, `purpose`, `attempts` |
| `platform_settings` | Super Admin global settings | Platform-scoped |

## Cross-Hospital Isolation Controls

- Every hospital-owned child table carries `hospital_id` and enforces composite foreign keys `(parent_id, hospital_id)` where applicable.
- Middleware validates `HospitalMembership` on every request; arbitrary `X-Hospital-Id` headers without active membership return `403 Forbidden`.
