from datetime import date, timedelta
from django.test import override_settings
from rest_framework.test import APITestCase
from apps.accounts.models import User
from apps.accounts.services import AuthService
from apps.doctors.models import Doctor
from apps.hospitals.models import Hospital


@override_settings(TESTING=True)
class AuthenticationTests(APITestCase):
    def setUp(self):
        from django.core.cache import cache

        cache.clear()
        self.super_admin = AuthService.bootstrap_super_admin(
            email="sa@test.medicloude.dev",
            password="SuperPassword@123",
            full_name="Test Super Admin",
        )
        self.hospital = Hospital.objects.create(
            code="CITY-01",
            name="City Clinic",
            email="city@clinic.dev",
            phone="+912233445566",
            address="Street 1",
            city="Mumbai",
            state="MH",
            registration_number="REG-CITY-1",
            status="ACTIVE",
        )

    def test_patient_registration_otp_login_refresh_logout_and_password_reset(self):
        # Public registration creates PATIENT only, even if privileged field is supplied
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Self Patient",
                "email": "self.patient@test.dev",
                "phone": "+919876543210",
                "password": "PatientSecret@99",
                "hospital_id": self.hospital.id,
                "role": "SUPER_ADMIN",
            },
            format="json",
        )
        self.assertEqual(reg.status_code, 201)
        otp = reg.data["data"]["dev_otp_preview"]
        self.assertEqual(len(otp), 6)

        # Wrong OTP fails
        bad_otp = self.client.post(
            "/api/v1/auth/verify-otp/",
            {"target": "self.patient@test.dev", "otp_code": "000000", "purpose": "EMAIL_VERIFY"},
            format="json",
        )
        self.assertEqual(bad_otp.status_code, 400)

        # Valid OTP verifies email
        good_otp = self.client.post(
            "/api/v1/auth/verify-email/",
            {"email": "self.patient@test.dev", "otp_code": otp},
            format="json",
        )
        self.assertEqual(good_otp.status_code, 200)

        # Reuse OTP fails
        reuse = self.client.post(
            "/api/v1/auth/verify-otp/",
            {"target": "self.patient@test.dev", "otp_code": otp, "purpose": "EMAIL_VERIFY"},
            format="json",
        )
        self.assertEqual(reuse.status_code, 400)

        # Login succeeds with PATIENT role (privilege escalation prevented)
        login_res = self.client.post(
            "/api/v1/auth/login/",
            {"email": "self.patient@test.dev", "password": "PatientSecret@99"},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)
        data = login_res.data["data"]
        self.assertEqual(data["active_role"], "PATIENT")

        # Refresh token rotation works and revokes old refresh token
        ref1 = self.client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": data["refresh_token"]},
            format="json",
        )
        self.assertEqual(ref1.status_code, 200)
        ref_reuse = self.client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": data["refresh_token"]},
            format="json",
        )
        self.assertEqual(ref_reuse.status_code, 401)

        # Logout revokes current access session
        new_access = ref1.data["data"]["access_token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {new_access}")
        logout_res = self.client.post("/api/v1/auth/logout/")
        self.assertEqual(logout_res.status_code, 200)
        me_after_logout = self.client.get("/api/v1/auth/me/")
        self.assertEqual(me_after_logout.status_code, 401)

        # Forgot & reset password via OTP
        self.client.credentials()
        fp = self.client.post("/api/v1/auth/forgot-password/", {"email": "self.patient@test.dev"}, format="json")
        self.assertEqual(fp.status_code, 200)
        reset_otp = fp.data["data"]["dev_otp"]
        rp = self.client.post(
            "/api/v1/auth/reset-password/",
            {"email": "self.patient@test.dev", "otp_code": reset_otp, "new_password": "NewPassword@2026"},
            format="json",
        )
        self.assertEqual(rp.status_code, 200)
        new_login = self.client.post(
            "/api/v1/auth/login/",
            {"email": "self.patient@test.dev", "password": "NewPassword@2026"},
            format="json",
        )
        self.assertEqual(new_login.status_code, 200)

    def test_patient_registers_without_hospital_and_selects_hospital_at_booking(self):
        doc_user = User.objects.create_user(
            email="doc.city@clinic.dev", password="Password@123", full_name="Dr. City", is_email_verified=True
        )
        doc = Doctor.objects.create(
            hospital=self.hospital, user=doc_user, license_number="LIC-C1", specialization="General"
        )

        # Register with NO hospital_id
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "No Hospital Patient",
                "email": "no.hosp@test.dev",
                "phone": "+919876500000",
                "password": "PatientSecret@99",
            },
            format="json",
        )
        self.assertEqual(reg.status_code, 201)

        login_res = self.client.post(
            "/api/v1/auth/login/",
            {"email": "no.hosp@test.dev", "password": "PatientSecret@99"},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertIsNone(login_res.data["data"]["active_hospital_id"])

        tok = login_res.data["data"]["access_token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok}")

        # Portal endpoints return 200 (empty lists) even before selecting a hospital
        self.assertEqual(self.client.get("/api/v1/appointments/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/prescriptions/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/laboratory/tests/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/billing/invoices/").status_code, 200)

        # Patient chooses hospital when booking
        docs = self.client.get(f"/api/v1/doctors/?target_hospital_id={self.hospital.id}")
        self.assertEqual(docs.status_code, 200)
        self.assertEqual(len(docs.data["data"]), 1)

        appt_date = (date.today() + timedelta(days=2)).isoformat()
        avail = self.client.get(
            f"/api/v1/appointments/availability/?target_hospital_id={self.hospital.id}&doctor_id={doc.id}&date={appt_date}&start_time=14:00&end_time=14:30"
        )
        self.assertEqual(avail.status_code, 200)
        self.assertTrue(avail.data["data"]["available"])

        book = self.client.post(
            "/api/v1/appointments/",
            {
                "hospital_id": self.hospital.id,
                "doctor_id": doc.id,
                "appointment_date": appt_date,
                "start_time": "14:00",
                "end_time": "14:30",
                "reason": "First visit",
            },
            format="json",
        )
        self.assertEqual(book.status_code, 201)
        self.assertEqual(book.data["data"]["hospital_name"], self.hospital.name)

    def test_resend_otp_attempt_limits_expiry_and_reset_token_flow(self):
        from django.utils import timezone
        from apps.accounts.models import OTPVerification

        self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "OTP Flow Patient",
                "email": "otpflow@test.dev",
                "phone": "+919876543211",
                "password": "PatientSecret@99",
            },
            format="json",
        )

        # Resend OTP via /resend-otp/
        resend = self.client.post(
            "/api/v1/auth/resend-otp/",
            {"email": "otpflow@test.dev", "purpose": "EMAIL_VERIFY"},
            format="json",
        )
        self.assertEqual(resend.status_code, 200)
        new_otp = resend.data["data"]["dev_otp"]

        # Exceed attempt limits
        for _ in range(5):
            bad = self.client.post(
                "/api/v1/auth/verify-otp/",
                {"target": "otpflow@test.dev", "otp_code": "999999", "purpose": "EMAIL_VERIFY"},
                format="json",
            )
            self.assertEqual(bad.status_code, 400)

        # Even valid OTP fails once locked out
        after_limit = self.client.post(
            "/api/v1/auth/verify-otp/",
            {"target": "otpflow@test.dev", "otp_code": new_otp, "purpose": "EMAIL_VERIFY"},
            format="json",
        )
        self.assertEqual(after_limit.status_code, 400)

        # Resend fresh OTP and test expiration
        resend2 = self.client.post(
            "/api/v1/auth/resend-otp/",
            {"email": "otpflow@test.dev", "purpose": "EMAIL_VERIFY"},
            format="json",
        )
        fresh_otp = resend2.data["data"]["dev_otp"]
        OTPVerification.objects.filter(target="otpflow@test.dev", is_used=False).update(
            expires_at=timezone.now() - timedelta(minutes=1)
        )
        expired_res = self.client.post(
            "/api/v1/auth/verify-otp/",
            {"target": "otpflow@test.dev", "otp_code": fresh_otp, "purpose": "EMAIL_VERIFY"},
            format="json",
        )
        self.assertEqual(expired_res.status_code, 400)

        # Multi-step password reset with verify-otp -> reset_token -> reset-password
        fp = self.client.post("/api/v1/auth/forgot-password/", {"email": "otpflow@test.dev"}, format="json")
        self.assertEqual(fp.status_code, 200)
        reset_otp = fp.data["data"]["dev_otp"]

        verified = self.client.post(
            "/api/v1/auth/verify-otp/",
            {"target": "otpflow@test.dev", "otp_code": reset_otp, "purpose": "PASSWORD_RESET"},
            format="json",
        )
        self.assertEqual(verified.status_code, 200)
        reset_token = verified.data["data"]["reset_token"]
        self.assertTrue(bool(reset_token))

        rp = self.client.post(
            "/api/v1/auth/reset-password/",
            {"email": "otpflow@test.dev", "reset_token": reset_token, "new_password": "ResetTokenPass@2026"},
            format="json",
        )
        self.assertEqual(rp.status_code, 200)

        # Single-use reset_token cannot be reused
        rp_reuse = self.client.post(
            "/api/v1/auth/reset-password/",
            {"email": "otpflow@test.dev", "reset_token": reset_token, "new_password": "AnotherPass@2026"},
            format="json",
        )
        self.assertEqual(rp_reuse.status_code, 400)

    def test_invitation_validation_and_cookie_csrf_refresh(self):
        from rest_framework.test import APIClient

        inv = AuthService.create_invitation(
            hospital_id=self.hospital.id,
            invited_by_user=self.super_admin,
            email="invited.doc@test.dev",
            full_name="Dr. Invited",
            role="DOCTOR",
            specialization="Neurology",
        )
        raw_tok = inv["dev_invitation_token"]

        val = self.client.get(f"/api/v1/auth/invitations/validate/?token={raw_tok}")
        self.assertEqual(val.status_code, 200)
        self.assertEqual(val.data["data"]["email"], "invited.doc@test.dev")
        self.assertEqual(val.data["data"]["role"], "DOCTOR")
        self.assertEqual(val.data["data"]["hospital_name"], "City Clinic")

        acc = self.client.post(
            "/api/v1/auth/invitations/accept/",
            {"token": raw_tok, "password": "DoctorPass@2026", "license_number": "LIC-900"},
            format="json",
        )
        self.assertEqual(acc.status_code, 200)

        # Validation fails after single-use acceptance
        val_after = self.client.post("/api/v1/auth/invitations/validate/", {"token": raw_tok}, format="json")
        self.assertEqual(val_after.status_code, 400)

        # Cookie-based refresh + CSRF protection
        csrf_client = APIClient(enforce_csrf_checks=True)
        csrf_res = csrf_client.get("/api/v1/auth/csrf/")
        self.assertEqual(csrf_res.status_code, 200)
        csrf_token = csrf_client.cookies["csrftoken"].value

        login_res = csrf_client.post(
            "/api/v1/auth/login/",
            {"email": "invited.doc@test.dev", "password": "DoctorPass@2026", "remember_me": True},
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertIn("mc_refresh_token", login_res.cookies)

        # Missing CSRF header fails when refreshing via HttpOnly cookie
        bad_refresh = csrf_client.post("/api/v1/auth/token/refresh/", {}, format="json")
        self.assertEqual(bad_refresh.status_code, 403)

        # With valid CSRF header, cookie refresh succeeds
        good_refresh = csrf_client.post(
            "/api/v1/auth/token/refresh/",
            {},
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(good_refresh.status_code, 200)
        self.assertTrue(bool(good_refresh.data["data"]["access_token"]))

    def test_strong_password_policy_enforced_on_registration_and_reset(self):
        # Short password (< 12 chars) rejected
        short_res = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Kavya Nair",
                "email": "kavya.nair@test.dev",
                "phone": "+919811112222",
                "password": "Short@12",
            },
            format="json",
        )
        self.assertEqual(short_res.status_code, 400)

        # Missing special character rejected
        no_special = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Kavya Nair",
                "email": "kavya.nair@test.dev",
                "phone": "+919811112222",
                "password": "StrongPass1234",
            },
            format="json",
        )
        self.assertEqual(no_special.status_code, 400)

        # Common/demo compromised password rejected
        demo_pw = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Kavya Nair",
                "email": "kavya.nair@test.dev",
                "phone": "+919811112222",
                "password": "MediCloud@2026!Secure",
            },
            format="json",
        )
        self.assertEqual(demo_pw.status_code, 400)

        # Personal info in password rejected
        personal_pw = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Kavya Nair",
                "email": "kavya.nair@test.dev",
                "phone": "+919811112222",
                "password": "Kavya@2026!Secure",
            },
            format="json",
        )
        self.assertEqual(personal_pw.status_code, 400)

        # Valid 12+ character strong password succeeds
        valid_res = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Kavya Nair",
                "email": "kavya.nair@test.dev",
                "phone": "+919811112222",
                "password": "V3ry$tr0ng#Health99",
            },
            format="json",
        )
        self.assertEqual(valid_res.status_code, 201)

    @override_settings(
        SMTP_ENABLED=True,
        EMAIL_HOST="smtp.test.local",
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="MediCloude <noreply@medicloude.test>",
    )
    def test_smtp_email_delivery_for_otp_reset_and_invitation(self):
        from django.core import mail
        from common.utils import redact_sensitive

        mail.outbox.clear()

        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Sanya Verma",
                "email": "sanya.verma@test.dev",
                "phone": "+919822223333",
                "password": "S3cure$Health#2026",
            },
            format="json",
        )
        self.assertEqual(reg.status_code, 201)
        otp = reg.data["data"]["dev_otp_preview"]
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["sanya.verma@test.dev"])
        self.assertIn(otp, mail.outbox[0].body)
        self.assertTrue(len(mail.outbox[0].alternatives) == 1)

        fp = self.client.post("/api/v1/auth/forgot-password/", {"email": "sanya.verma@test.dev"}, format="json")
        self.assertEqual(fp.status_code, 200)
        reset_otp = fp.data["data"]["dev_otp"]
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn(reset_otp, mail.outbox[1].body)

        AuthService.create_invitation(
            hospital_id=self.hospital.id,
            invited_by_user=self.super_admin,
            email="smtp.nurse@test.dev",
            full_name="Nurse Meera",
            role="RECEPTIONIST",
        )
        self.assertEqual(len(mail.outbox), 3)
        self.assertEqual(mail.outbox[2].to, ["smtp.nurse@test.dev"])
        self.assertIn("/accept-invitation?token=", mail.outbox[2].body)

        redacted = redact_sensitive({"otp_code": otp, "variables": {"otp_code": otp, "accept_url": "https://x"}})
        self.assertEqual(redacted["otp_code"], "[REDACTED]")
        self.assertEqual(redacted["variables"]["otp_code"], "[REDACTED]")
        self.assertEqual(redacted["variables"]["accept_url"], "[REDACTED]")

    def test_hospital_admin_can_add_all_staff_roles_except_patient(self):
        from apps.accounts.models import HospitalMembership

        ha_user = User.objects.create_user(
            email="ha.staff@test.dev",
            password="Admin$tr0ng#2026",
            full_name="Hospital Admin",
            is_email_verified=True,
        )
        HospitalMembership.objects.create(
            user=ha_user, hospital=self.hospital, role="HOSPITAL_ADMIN", is_primary=True
        )
        ha_tok = self.client.post(
            "/api/v1/auth/login/",
            {"email": "ha.staff@test.dev", "password": "Admin$tr0ng#2026"},
            format="json",
        ).data["data"]["access_token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {ha_tok}")

        for idx, role in enumerate(["DOCTOR", "RECEPTIONIST", "LAB_TECHNICIAN", "PHARMACIST", "ACCOUNTANT"]):
            res = self.client.post(
                "/api/v1/users/",
                {
                    "full_name": f"Staff {role.title()}",
                    "email": f"direct.{role.lower()}@test.dev",
                    "phone": f"+91980001000{idx}",
                    "role": role,
                    "password": "V3ry$tr0ng#Staff99",
                    "specialization": "Cardiology" if role == "DOCTOR" else None,
                    "license_number": "MMC-DIRECT-101" if role == "DOCTOR" else None,
                },
                format="json",
            )
            self.assertEqual(res.status_code, 201, res.data)
            self.assertEqual(res.data["data"]["role"], role)

        # Patient and privileged admin roles cannot be created via Hospital Admin staff creation
        for disallowed in ["PATIENT", "HOSPITAL_ADMIN", "SUPER_ADMIN"]:
            bad = self.client.post(
                "/api/v1/users/",
                {
                    "full_name": "Disallowed User",
                    "email": f"bad.{disallowed.lower()}@test.dev",
                    "role": disallowed,
                    "password": "V3ry$tr0ng#Staff99",
                },
                format="json",
            )
            self.assertEqual(bad.status_code, 400)

        # Newly added doctor can immediately log in
        self.client.credentials()
        doc_login = self.client.post(
            "/api/v1/auth/login/",
            {"email": "direct.doctor@test.dev", "password": "V3ry$tr0ng#Staff99"},
            format="json",
        )
        self.assertEqual(doc_login.status_code, 200)
        self.assertEqual(doc_login.data["data"]["active_role"], "DOCTOR")
