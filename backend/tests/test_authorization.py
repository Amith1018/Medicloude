from datetime import date, time, timedelta
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.accounts.models import HospitalMembership, User
from apps.accounts.services import AuthService
from apps.appointments.models import Appointment, Consultation
from apps.doctors.models import Doctor
from apps.hospitals.models import Hospital
from apps.patients.models import Patient, PatientHospitalLink
from apps.prescriptions.models import Prescription


@override_settings(TESTING=True)
class AuthorizationTests(APITestCase):
    def setUp(self):
        self.sa = AuthService.bootstrap_super_admin("sa@rbac.dev", "SuperPass@123", "SA")
        self.hosp = Hospital.objects.create(
            code="RBAC-1",
            name="RBAC Hospital",
            email="rbac@hosp.dev",
            phone="+911122334455",
            address="Road 1",
            city="Mumbai",
            state="MH",
            registration_number="REG-RBAC-1",
            status="ACTIVE",
        )

        def mk(email, role):
            u = User.objects.create_user(email=email, password="Password@123", full_name=role, is_email_verified=True)
            HospitalMembership.objects.create(user=u, hospital=self.hosp, role=role, is_primary=True)
            return u

        self.doc_user = mk("doc@rbac.dev", "DOCTOR")
        self.rec_user = mk("rec@rbac.dev", "RECEPTIONIST")
        self.pharm_user = mk("pharm@rbac.dev", "PHARMACIST")
        self.pat1_user = mk("pat1@rbac.dev", "PATIENT")
        self.pat2_user = mk("pat2@rbac.dev", "PATIENT")

        self.doctor = Doctor.objects.create(
            hospital=self.hosp, user=self.doc_user, license_number="LIC-1", specialization="General"
        )
        self.pat1 = Patient.objects.create(user=self.pat1_user, mrn="MRN-1", full_name="Pat One", phone="+919000000001")
        self.pat2 = Patient.objects.create(user=self.pat2_user, mrn="MRN-2", full_name="Pat Two", phone="+919000000002")
        PatientHospitalLink.objects.create(patient=self.pat1, hospital=self.hosp, status="VERIFIED")
        PatientHospitalLink.objects.create(patient=self.pat2, hospital=self.hosp, status="VERIFIED")

        self.appt = Appointment.objects.create(
            hospital=self.hosp,
            patient=self.pat1,
            doctor=self.doctor,
            appointment_date=date.today() + timedelta(days=1),
            start_time=time(10, 0),
            end_time=time(10, 30),
            status="COMPLETED",
        )
        Consultation.objects.create(
            hospital=self.hosp,
            appointment=self.appt,
            patient=self.pat1,
            doctor=self.doctor,
            diagnosis="Confidential Dx",
            clinical_notes="Confidential Notes",
        )
        self.rx = Prescription.objects.create(hospital=self.hosp, patient=self.pat1, doctor=self.doctor, diagnosis="URI")

    def _token(self, email):
        res = self.client.post("/api/v1/auth/login/", {"email": email, "password": "Password@123"}, format="json")
        return res.data["data"]["access_token"]

    def test_role_boundaries_enforced(self):
        # Super Admin cannot read clinical patient or appointment records
        sa_tok = self.client.post("/api/v1/auth/login/", {"email": "sa@rbac.dev", "password": "SuperPass@123"}, format="json").data["data"]["access_token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {sa_tok}", HTTP_X_HOSPITAL_ID=str(self.hosp.id))
        self.assertEqual(self.client.get("/api/v1/patients/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/appointments/").status_code, 403)

        # Receptionist cannot view confidential consultation notes
        rec_tok = self._token("rec@rbac.dev")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {rec_tok}")
        appts = self.client.get("/api/v1/appointments/").data["data"]
        self.assertNotIn("consultation", appts[0])
        self.assertEqual(self.client.get(f"/api/v1/appointments/{self.appt.id}/consultation/").status_code, 403)

        # Pharmacist cannot create or modify doctor prescriptions
        pharm_tok = self._token("pharm@rbac.dev")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {pharm_tok}")
        self.assertEqual(self.client.put(f"/api/v1/prescriptions/{self.rx.id}/", {"notes": "Edit"}, format="json").status_code, 403)

        # Patient 2 cannot read Patient 1's medical record
        pat2_tok = self._token("pat2@rbac.dev")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {pat2_tok}")
        self.assertEqual(self.client.get(f"/api/v1/patients/{self.pat1.id}/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/hospitals/").status_code, 403)
