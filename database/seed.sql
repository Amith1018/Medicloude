-- MediCloude Development & Testing Seed Data (MySQL 8)
-- WARNING: Strictly for local development and testing only. Do NOT run in production.
-- Note: For interactive local login with Argon2id hashes, run `flask seed-dev` in backend/.

USE medicloude_db;

INSERT INTO role_permissions (role, permission, description) VALUES
  ('SUPER_ADMIN', 'platform.manage', 'Manage hospitals, subscriptions, and platform settings'),
  ('HOSPITAL_ADMIN', 'hospital.manage', 'Manage hospital profile, staff, departments, beds, and analytics'),
  ('DOCTOR', 'clinical.manage', 'View assigned appointments, write consultations, prescriptions, and order labs'),
  ('RECEPTIONIST', 'frontdesk.manage', 'Register patients, book appointments, check-in, and manage admissions'),
  ('LAB_TECHNICIAN', 'laboratory.manage', 'Update sample status, enter lab results, and upload reports'),
  ('PHARMACIST', 'pharmacy.manage', 'Manage medicine stock and dispense authorized prescriptions'),
  ('ACCOUNTANT', 'billing.manage', 'Create invoices, record sandbox payments, and generate receipts'),
  ('PATIENT', 'patient.self', 'View own appointments, medical history, lab reports, and invoices')
ON DUPLICATE KEY UPDATE description = VALUES(description);

INSERT INTO platform_settings (setting_key, setting_value, description) VALUES
  ('maintenance_mode', '{"enabled": false, "message": "All systems operational"}', 'Global platform maintenance toggle'),
  ('registration_policy', '{"allow_patient_self_signup": true, "require_otp_verification": true}', 'Patient onboarding policy'),
  ('security_policy', '{"max_failed_logins": 5, "lockout_minutes": 15, "session_ttl_minutes": 30}', 'Authentication security policy')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
