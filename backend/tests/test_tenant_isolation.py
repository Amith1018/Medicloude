from django.test import override_settings
from rest_framework.test import APITestCase
from apps.accounts.services import AuthService


@override_settings(TESTING=True)
class TenantIsolationTests(APITestCase):
    def setUp(self):
        AuthService.bootstrap_super_admin("sa@tenant.dev", "SuperPassword@123", "SA")
        sa_tok = self.client.post(
            "/api/v1/auth/login/", {"email": "sa@tenant.dev", "password": "SuperPassword@123"}, format="json"
        ).data["data"]["access_token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {sa_tok}")

        self.h1 = self.client.post(
            "/api/v1/hospitals/",
            {
                "code": "HOSP-A",
                "name": "Alpha Hospital",
                "email": "alpha@hosp.dev",
                "phone": "+911111111111",
                "address": "Addr A",
                "city": "Mumbai",
                "state": "MH",
                "registration_number": "REG-A",
                "admin_email": "admin.a@hosp.dev",
                "admin_name": "Admin A",
            },
            format="json",
        ).data["data"]

        self.h2 = self.client.post(
            "/api/v1/hospitals/",
            {
                "code": "HOSP-B",
                "name": "Beta Hospital",
                "email": "beta@hosp.dev",
                "phone": "+912222222222",
                "address": "Addr B",
                "city": "Pune",
                "state": "MH",
                "registration_number": "REG-B",
                "admin_email": "admin.b@hosp.dev",
                "admin_name": "Admin B",
            },
            format="json",
        ).data["data"]

        self.client.credentials()
        self.client.post(
            "/api/v1/auth/invitations/accept/",
            {"token": self.h1["admin_invitation"]["dev_invitation_token"], "password": "Password@123"},
            format="json",
        )
        self.client.post(
            "/api/v1/auth/invitations/accept/",
            {"token": self.h2["admin_invitation"]["dev_invitation_token"], "password": "Password@123"},
            format="json",
        )

    def test_cross_hospital_isolation_and_explicit_sharing_consent(self):
        t1 = self.client.post(
            "/api/v1/auth/login/", {"email": "admin.a@hosp.dev", "password": "Password@123"}, format="json"
        ).data["data"]["access_token"]
        t2 = self.client.post(
            "/api/v1/auth/login/", {"email": "admin.b@hosp.dev", "password": "Password@123"}, format="json"
        ).data["data"]["access_token"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {t1}")
        pat_a = self.client.post(
            "/api/v1/patients/",
            {"full_name": "Secret Patient A", "phone": "+919999888877", "email": "pata@hosp.dev"},
            format="json",
        )
        self.assertEqual(pat_a.status_code, 201)
        pat_a_id = pat_a.data["data"]["id"]

        # Hospital B admin sees 0 patients in Hospital B
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {t2}")
        list_b = self.client.get("/api/v1/patients/")
        self.assertEqual(list_b.status_code, 200)
        self.assertEqual(len(list_b.data["data"]), 0)

        # Hospital B admin cannot read Hospital A patient by ID
        self.assertEqual(self.client.get(f"/api/v1/patients/{pat_a_id}/").status_code, 403)

        # Hospital B admin cannot spoof X-Hospital-Id header
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {t2}", HTTP_X_HOSPITAL_ID=str(self.h1["hospital"]["id"]))
        self.assertEqual(self.client.get("/api/v1/patients/").status_code, 401)

        # No shared summary without explicit consent
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {t2}")
        self.assertEqual(self.client.get(f"/api/v1/patients/{pat_a_id}/shared-summary/").status_code, 403)

        # Grant explicit consent from Hospital A -> Hospital B
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {t1}")
        consent = self.client.post(
            f"/api/v1/patients/{pat_a_id}/share-consent/",
            {"target_hospital_id": self.h2["hospital"]["id"]},
            format="json",
        )
        self.assertEqual(consent.status_code, 201)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {t2}")
        shared = self.client.get(f"/api/v1/patients/{pat_a_id}/shared-summary/")
        self.assertEqual(shared.status_code, 200)
        self.assertEqual(shared.data["data"]["patient"]["full_name"], "Secret Patient A")
