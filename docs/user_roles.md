# MediCloude User Roles & Permissions

MediCloude enforces exactly eight distinct roles:

| Role | Scope | Capabilities | Explicit Restrictions |
|---|---|---|---|
| `SUPER_ADMIN` | Platform | Register/approve/suspend hospitals, manage subscriptions, view platform analytics & audit logs, platform settings | **Blocked** from direct clinical record endpoints (`/patients`, `/appointments`, `/laboratory`, `/prescriptions`) |
| `HOSPITAL_ADMIN` | Hospital | Manage hospital profile, invite/suspend staff, departments, patients, beds, billing & analytics | Isolated to verified hospital memberships |
| `DOCTOR` | Hospital | Assigned appointments, write confidential consultations/diagnoses, create prescriptions, order lab tests, manage schedule | Cannot edit other doctors' profiles or prescriptions |
| `RECEPTIONIST` | Hospital | Register patients, book/reschedule/check-in appointments, view doctor availability, admit/discharge, basic billing | **Cannot** view confidential consultation notes |
| `LAB_TECHNICIAN` | Hospital | View lab test queue, update sample collection status, enter lab results, upload reports | Isolated to hospital lab tests |
| `PHARMACIST` | Hospital | Manage medicine inventory & expiry, view authorized prescriptions, dispense medication | **Cannot** create or modify doctor prescriptions |
| `ACCOUNTANT` | Hospital | Create invoices, track outstanding balances, record sandbox payments, issue receipts | Isolated to hospital billing |
| `PATIENT` | Self | Book/cancel own appointments, view own medical history, prescriptions, lab reports, invoices, link hospitals | Strictly limited to own records (`patient.user_id == current_user.id`) |
