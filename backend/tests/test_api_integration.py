import importlib.util
import os
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.accounts.services import AuthService

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def _load_lambda(folder_name: str):
    path = PROJECT_ROOT / "lambda" / folder_name / "handler.py"
    spec = importlib.util.spec_from_file_location(f"django_test_lambda_{folder_name}", str(path))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


@override_settings(TESTING=True)
class APIIntegrationTests(APITestCase):
    def setUp(self):
        AuthService.bootstrap_super_admin("sa@e2e.dev", "SuperPassword@123", "Super Admin")

    def _login(self, email, password):
        res = self.client.post("/api/v1/auth/login/", {"email": email, "password": password}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        return res.data["data"]["access_token"]

    def test_health_and_ready_endpoints(self):
        self.assertEqual(self.client.get("/health/").status_code, 200)
        self.assertEqual(self.client.get("/ready/").status_code, 200)
        with override_settings(SECURE_SSL_REDIRECT=True, SECURE_REDIRECT_EXEMPT=[r"^health/?$", r"^ready/?$"]):
            self.assertEqual(self.client.get("/health").status_code, 200)
            self.assertEqual(self.client.get("/health/").status_code, 200)
            self.assertEqual(self.client.get("/ready").status_code, 200)
            self.assertEqual(self.client.get("/ready/").status_code, 200)

    def test_complete_end_to_end_hospital_workflow_and_lambdas(self):
        sa_tok = self._login("sa@e2e.dev", "SuperPassword@123")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {sa_tok}")

        hosp = self.client.post(
            "/api/v1/hospitals/",
            {
                "code": "METRO-01",
                "name": "Metro Care Hospital",
                "email": "contact@metrocare.dev",
                "phone": "+912240009999",
                "address": "100 Health Avenue",
                "city": "Mumbai",
                "state": "Maharashtra",
                "registration_number": "REG-MH-9001",
                "admin_email": "hadmin@metrocare.dev",
                "admin_name": "Priya Admin",
            },
            format="json",
        ).data["data"]

        self.client.credentials()
        ha_tok_raw = hosp["admin_invitation"]["dev_invitation_token"]
        self.assertEqual(
            self.client.post("/api/v1/auth/invitations/accept/", {"token": ha_tok_raw, "password": "AdminPass@123"}, format="json").status_code,
            200,
        )
        # Single-use check
        self.assertEqual(
            self.client.post("/api/v1/auth/invitations/accept/", {"token": ha_tok_raw, "password": "AdminPass@123"}, format="json").status_code,
            400,
        )

        ha_tok = self._login("hadmin@metrocare.dev", "AdminPass@123")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {ha_tok}")

        staff = {}
        for email, name, role, spec in [
            ("doc@metrocare.dev", "Dr. Arjun Rao", "DOCTOR", "Cardiology"),
            ("rec@metrocare.dev", "Maya Reception", "RECEPTIONIST", None),
            ("lab@metrocare.dev", "Rohan Lab", "LAB_TECHNICIAN", None),
            ("pharm@metrocare.dev", "Sneha Pharm", "PHARMACIST", None),
            ("acct@metrocare.dev", "Karan Acct", "ACCOUNTANT", None),
        ]:
            inv = self.client.post(
                "/api/v1/users/invitations/",
                {"email": email, "full_name": name, "role": role, "specialization": spec},
                format="json",
            )
            self.assertEqual(inv.status_code, 201)
            staff[role] = inv.data["data"]["dev_invitation_token"]

        self.client.credentials()
        for role, tok in staff.items():
            self.assertEqual(
                self.client.post(
                    "/api/v1/auth/invitations/accept/",
                    {"token": tok, "password": "StaffPass@123", "license_number": "LIC-77" if role == "DOCTOR" else None},
                    format="json",
                ).status_code,
                200,
            )

        doc_tok = self._login("doc@metrocare.dev", "StaffPass@123")
        rec_tok = self._login("rec@metrocare.dev", "StaffPass@123")
        lab_tok = self._login("lab@metrocare.dev", "StaffPass@123")
        pharm_tok = self._login("pharm@metrocare.dev", "StaffPass@123")
        acct_tok = self._login("acct@metrocare.dev", "StaffPass@123")

        # Pharmacist adds medicine
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {pharm_tok}")
        med = self.client.post(
            "/api/v1/pharmacy/medicines/",
            {
                "sku": "AMOX-500",
                "name": "Amoxicillin 500mg",
                "stock_quantity": 25,
                "reorder_level": 20,
                "unit_price": 15.0,
                "expiry_date": (date.today() + timedelta(days=180)).isoformat(),
            },
            format="json",
        )
        self.assertEqual(med.status_code, 201)
        med_id = med.data["data"]["id"]

        # Receptionist registers patient + beds
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {rec_tok}")
        pat = self.client.post(
            "/api/v1/patients/",
            {"full_name": "Vikram Patient", "email": "vikram@metrocare.dev", "phone": "+919822223333", "password": "PatientPass@123"},
            format="json",
        )
        self.assertEqual(pat.status_code, 201)
        pat_id = pat.data["data"]["id"]
        doctor_id = self.client.get("/api/v1/doctors/").data["data"][0]["id"]

        # Patient books appointment + double booking blocked
        pat_tok = self._login("vikram@metrocare.dev", "PatientPass@123")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {pat_tok}")
        appt_date = (date.today() + timedelta(days=1)).isoformat()
        appt = self.client.post(
            "/api/v1/appointments/",
            {"patient_id": pat_id, "doctor_id": doctor_id, "appointment_date": appt_date, "start_time": "10:00", "end_time": "10:30", "reason": "Checkup"},
            format="json",
        )
        self.assertEqual(appt.status_code, 201)
        appt_id = appt.data["data"]["id"]

        dup = self.client.post(
            "/api/v1/appointments/",
            {"patient_id": pat_id, "doctor_id": doctor_id, "appointment_date": appt_date, "start_time": "10:15", "end_time": "10:45"},
            format="json",
        )
        self.assertEqual(dup.status_code, 400)

        # Doctor consults, creates prescription & orders lab
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {doc_tok}")
        self.assertEqual(
            self.client.post(
                f"/api/v1/appointments/{appt_id}/consultation/",
                {"chief_complaint": "Fever", "clinical_notes": "Prescribed antibiotic", "diagnosis": "URI", "vitals": {"bp": "120/80"}},
                format="json",
            ).status_code,
            200,
        )
        rx = self.client.post(
            "/api/v1/prescriptions/",
            {
                "patient_id": pat_id,
                "appointment_id": appt_id,
                "diagnosis": "URI",
                "items": [{"medicine_id": med_id, "dosage": "500mg", "frequency": "TID", "duration_days": 3, "quantity_prescribed": 9}],
            },
            format="json",
        )
        self.assertEqual(rx.status_code, 201)
        rx_id = rx.data["data"]["id"]
        rx_item_id = rx.data["data"]["items"][0]["id"]

        lab_test = self.client.post(
            "/api/v1/laboratory/tests/",
            {"patient_id": pat_id, "appointment_id": appt_id, "test_code": "CBC-01", "test_name": "CBC", "fee": 450},
            format="json",
        )
        self.assertEqual(lab_test.status_code, 201)
        lab_test_id = lab_test.data["data"]["id"]

        # Lab Tech enters result & uploads PDF
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {lab_tok}")
        self.assertEqual(
            self.client.patch(f"/api/v1/laboratory/tests/{lab_test_id}/sample-status/", {"sample_status": "COLLECTED"}, format="json").status_code,
            200,
        )
        self.assertEqual(
            self.client.post(f"/api/v1/laboratory/tests/{lab_test_id}/report/", {"result_summary": "WBC 11.8", "is_abnormal": True}, format="json").status_code,
            200,
        )
        pdf_file = SimpleUploadedFile("cbc_report.pdf", b"%PDF-1.4 test lab report", content_type="application/pdf")
        up = self.client.post(
            "/api/v1/documents/upload/",
            {"category": "LAB_REPORT", "patient_id": str(pat_id), "resource_id": str(lab_test_id), "file": pdf_file},
            format="multipart",
        )
        self.assertEqual(up.status_code, 201)
        doc_id = up.data["data"]["id"]

        # Disallowed file extension rejected
        bad_file = SimpleUploadedFile("evil.exe", b"MZ", content_type="application/octet-stream")
        self.assertEqual(
            self.client.post("/api/v1/documents/upload/", {"category": "LAB_REPORT", "file": bad_file}, format="multipart").status_code,
            400,
        )

        # Patient accesses lab report & download URL
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {pat_tok}")
        self.assertEqual(self.client.get(f"/api/v1/documents/{doc_id}/download-url/").status_code, 200)
        pat_notifs = self.client.get("/api/v1/notifications/").data["data"]
        self.assertTrue(any(n["event_type"] == "LAB_REPORT_READY" for n in pat_notifs))

        # Pharmacist dispenses -> stock drops below reorder level -> low-stock alert for Hospital Admin
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {pharm_tok}")
        disp = self.client.post(
            f"/api/v1/prescriptions/{rx_id}/dispense/",
            {"items": [{"prescription_item_id": rx_item_id, "quantity": 9}]},
            format="json",
        )
        self.assertEqual(disp.status_code, 200)
        self.assertEqual(disp.data["data"]["status"], "DISPENSED")

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {ha_tok}")
        ha_notifs = self.client.get("/api/v1/notifications/").data["data"]
        self.assertTrue(any(n["event_type"] == "PHARMACY_LOW_STOCK" for n in ha_notifs))

        # Beds & Admission/Discharge lifecycle
        bed = self.client.post(
            "/api/v1/beds/",
            {"ward_name": "ICU", "bed_number": "ICU-01", "bed_type": "ICU", "daily_rate": 5000},
            format="json",
        ).data["data"]
        adm = self.client.post(
            "/api/v1/admissions/",
            {"patient_id": pat_id, "bed_id": bed["id"], "admission_reason": "Observation"},
            format="json",
        )
        self.assertEqual(adm.status_code, 201)
        self.assertEqual(
            self.client.post(f"/api/v1/admissions/{adm.data['data']['id']}/discharge/", {"discharge_summary": "Stable"}, format="json").status_code,
            200,
        )

        # Accountant billing & sandbox payment
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {acct_tok}")
        inv = self.client.post(
            "/api/v1/billing/invoices/",
            {"patient_id": pat_id, "appointment_id": appt_id, "items": [{"description": "Consult", "quantity": 1, "unit_price": 500}]},
            format="json",
        )
        self.assertEqual(inv.status_code, 201)
        pay = self.client.post(
            "/api/v1/payments/",
            {"invoice_id": inv.data["data"]["id"], "amount": 500, "payment_method": "SANDBOX_CARD"},
            format="json",
        )
        self.assertEqual(pay.status_code, 201)
        self.assertEqual(pay.data["data"]["payment_mode"], "TEST_SANDBOX")

        # Analytics check
        self.assertEqual(self.client.get("/api/v1/analytics/hospital/").status_code, 200)

    def test_lambda_handlers_direct_invocation(self):
        with patch.dict(
            os.environ,
            {
                "DJANGO_ENV": "development",
                "FLASK_ENV": "development",
                "SMTP_ENABLED": "false",
                "SES_ENABLED": "false",
                "SNS_ENABLED": "false",
            },
            clear=False,
        ):
            otp_mod = _load_lambda("otp")
            gen = otp_mod.lambda_handler({"action": "generate", "recipient": "u@mc.dev", "return_test_otp": True}, None)
            self.assertEqual(gen["status"], "GENERATED")
            ok = otp_mod.lambda_handler({"action": "verify", "recipient": "u@mc.dev", "otp_code": gen["test_otp"]}, None)
            self.assertTrue(ok["verified"])

            with patch.dict(os.environ, {"DJANGO_ENV": "production"}, clear=False):
                prod_gen = otp_mod.lambda_handler(
                    {"action": "generate", "recipient": "prod@mc.dev", "return_test_otp": True},
                    None,
                )
                self.assertEqual(prod_gen["status"], "GENERATED")
                self.assertNotIn("test_otp", prod_gen)

            email_mod = _load_lambda("email_notification")
            em = email_mod.lambda_handler(
                {"template": "appointment_confirmation", "recipient": "u@mc.dev", "subject": "Confirmed", "variables": {}},
                None,
            )
            self.assertEqual(em["status"], "SENT")
            self.assertEqual(em["delivery_mode"], "SANDBOX_LOG")

            event_mod = _load_lambda("event_notification")
            ev = event_mod.lambda_handler(
                {"event_type": "LAB_REPORT_READY", "title": "Ready", "message": "Done", "idempotency_key": "dj-lam-1"},
                None,
            )
            self.assertEqual(ev["statusCode"], 200)
