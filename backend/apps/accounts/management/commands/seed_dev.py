import os
import uuid
from datetime import date, time, timedelta
from decimal import Decimal
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import HospitalMembership, User
from apps.admissions.models import Bed
from apps.appointments.models import Appointment, Consultation
from apps.billing.models import Invoice, InvoiceItem, Payment
from apps.departments.models import Department
from apps.doctors.models import Doctor, DoctorSchedule
from apps.hospitals.models import Hospital, PlatformSetting
from apps.laboratory.models import LabReport, LabTest
from apps.notifications.models import Notification
from apps.patients.models import Patient, PatientHospitalLink
from apps.pharmacy.models import Medicine
from apps.prescriptions.models import Prescription, PrescriptionItem


class Command(BaseCommand):
    help = "Seed development/testing data ONLY. Never run in production."

    @transaction.atomic
    def handle(self, *args, **options):
        if os.getenv("DJANGO_ENV") == "production":
            raise CommandError("seed_dev cannot be executed in production mode")

        if User.objects.filter(email="superadmin@medicloude.dev").exists():
            self.stdout.write("Development data already seeded.")
            return

        super_admin = User.objects.create_superuser(
            email="superadmin@medicloude.dev",
            password="MediCloude@2026",
            full_name="Aarav Mehta (Super Admin)",
            phone="+919800000001",
        )

        hosp1 = Hospital.objects.create(
            code="APOL-MUM",
            name="MediCloude Mumbai Central Hospital",
            email="admin@mumbaicentral.medicloude.dev",
            phone="+912240001000",
            address="14 Marine Drive Healthcare Plaza",
            city="Mumbai",
            state="Maharashtra",
            country="India",
            postal_code="400020",
            registration_number="MH-MUM-2026-001",
            status="ACTIVE",
            subscription_plan="ENTERPRISE",
        )
        hosp2 = Hospital.objects.create(
            code="SYND-BLR",
            name="Synergy Heart & Trauma Institute",
            email="admin@synergyblr.medicloude.dev",
            phone="+918040002000",
            address="88 Indiranagar 100ft Road",
            city="Bengaluru",
            state="Karnataka",
            country="India",
            postal_code="560038",
            registration_number="KA-BLR-2026-002",
            status="ACTIVE",
            subscription_plan="GROWTH",
        )

        card_dept = Department.objects.create(hospital=hosp1, code="CARD", name="Cardiology", head_doctor_name="Dr. Priya Sharma", floor="3rd Floor")
        gen_dept = Department.objects.create(hospital=hosp1, code="GEN", name="General Medicine", head_doctor_name="Dr. Rohan Verma", floor="1st Floor")
        orth_dept = Department.objects.create(hospital=hosp1, code="ORTH", name="Orthopedics", floor="2nd Floor")
        Department.objects.create(hospital=hosp2, code="CARD", name="Cardiac Sciences", floor="2nd Floor")

        def mk_user(email, full_name, phone):
            return User.objects.create_user(
                email=email,
                password="MediCloude@2026",
                full_name=full_name,
                phone=phone,
                is_email_verified=True,
                status="ACTIVE",
            )

        h1_admin = mk_user("admin@mumbaicentral.dev", "Neha Kapoor", "+919800000002")
        h1_doc = mk_user("doctor@mumbaicentral.dev", "Dr. Priya Sharma", "+919800000003")
        h1_rec = mk_user("reception@mumbaicentral.dev", "Kiran Deshmukh", "+919800000004")
        h1_lab = mk_user("lab@mumbaicentral.dev", "Siddharth Nair", "+919800000005")
        h1_pharm = mk_user("pharmacy@mumbaicentral.dev", "Ananya Iyer", "+919800000006")
        h1_acct = mk_user("accounts@mumbaicentral.dev", "Vikram Joshi", "+919800000007")
        h1_pat_user = mk_user("patient@mumbaicentral.dev", "Rahul Kulkarni", "+919800000008")
        h2_admin = mk_user("admin@synergyblr.dev", "Meera Krishnan", "+919800000009")

        HospitalMembership.objects.create(user=h1_admin, hospital=hosp1, role="HOSPITAL_ADMIN", is_primary=True)
        HospitalMembership.objects.create(user=h1_doc, hospital=hosp1, role="DOCTOR", department=card_dept, is_primary=True)
        HospitalMembership.objects.create(user=h1_rec, hospital=hosp1, role="RECEPTIONIST", is_primary=True)
        HospitalMembership.objects.create(user=h1_lab, hospital=hosp1, role="LAB_TECHNICIAN", is_primary=True)
        HospitalMembership.objects.create(user=h1_pharm, hospital=hosp1, role="PHARMACIST", is_primary=True)
        HospitalMembership.objects.create(user=h1_acct, hospital=hosp1, role="ACCOUNTANT", is_primary=True)
        HospitalMembership.objects.create(user=h1_pat_user, hospital=hosp1, role="PATIENT", is_primary=True)
        HospitalMembership.objects.create(user=h2_admin, hospital=hosp2, role="HOSPITAL_ADMIN", is_primary=True)

        doctor1 = Doctor.objects.create(
            hospital=hosp1,
            user=h1_doc,
            department=card_dept,
            license_number="MMC-2026-4412",
            specialization="Interventional Cardiology",
            qualification="MBBS, MD, DM (Cardiology)",
            experience_years=11,
            consultation_fee=Decimal("1200.00"),
            is_available=True,
        )
        for dow in range(5):
            DoctorSchedule.objects.create(
                hospital=hosp1, doctor=doctor1, day_of_week=dow, start_time=time(9, 0), end_time=time(17, 0), slot_duration_minutes=30
            )

        patient1 = Patient.objects.create(
            user=h1_pat_user,
            mrn="MRN-MUM-10001",
            full_name="Rahul Kulkarni",
            email="patient@mumbaicentral.dev",
            phone="+919800000008",
            date_of_birth=date(1990, 5, 14),
            gender="Male",
            blood_group="O+",
            address="Bandra West, Mumbai",
            allergies="Penicillin",
            chronic_conditions="Mild Hypertension",
        )
        PatientHospitalLink.objects.create(
            patient=patient1, hospital=hosp1, hospital_patient_code="APOL-MUM-00001", status="VERIFIED", verified_by_user=h1_rec
        )

        Bed.objects.create(hospital=hosp1, department=card_dept, ward_name="Cardiac ICU", bed_number="ICU-101", bed_type="ICU", daily_rate=Decimal("6500.00"), status="AVAILABLE")
        Bed.objects.create(hospital=hosp1, department=gen_dept, ward_name="General Ward A", bed_number="GEN-201", bed_type="GENERAL", daily_rate=Decimal("1800.00"), status="AVAILABLE")
        Bed.objects.create(hospital=hosp1, department=orth_dept, ward_name="Private Suite", bed_number="PRV-301", bed_type="PRIVATE", daily_rate=Decimal("4200.00"), status="MAINTENANCE")

        med1 = Medicine.objects.create(
            hospital=hosp1,
            sku="MED-ATOR-20",
            name="Atorvastatin 20mg",
            generic_name="Atorvastatin Calcium",
            category="CARDIOLOGY",
            manufacturer="MediLife Pharma",
            batch_number="B2601",
            unit="TABLET",
            stock_quantity=180,
            reorder_level=30,
            unit_price=Decimal("12.50"),
            expiry_date=date.today() + timedelta(days=365),
        )
        Medicine.objects.create(
            hospital=hosp1,
            sku="MED-AMLO-5",
            name="Amlodipine 5mg",
            generic_name="Amlodipine Besylate",
            category="CARDIOLOGY",
            manufacturer="MediLife Pharma",
            batch_number="B2608",
            unit="TABLET",
            stock_quantity=14,
            reorder_level=20,
            unit_price=Decimal("8.00"),
            expiry_date=date.today() + timedelta(days=240),
        )

        appt = Appointment.objects.create(
            hospital=hosp1,
            patient=patient1,
            doctor=doctor1,
            department=card_dept,
            appointment_date=date.today(),
            start_time=time(10, 0),
            end_time=time(10, 30),
            status="COMPLETED",
            reason="Routine cardiac checkup and BP review",
            booked_by_user=h1_rec,
        )
        Consultation.objects.create(
            hospital=hosp1,
            appointment=appt,
            patient=patient1,
            doctor=doctor1,
            chief_complaint="Occasional morning fatigue",
            clinical_notes="BP 132/84 mmHg. Heart sounds S1 S2 normal. Advised lipid profile and medication continuation.",
            diagnosis="Essential Hypertension (Controlled)",
            vitals_json={"bp": "132/84", "pulse": 74, "spo2": "99%"},
        )

        rx = Prescription.objects.create(
            hospital=hosp1, patient=patient1, doctor=doctor1, appointment=appt, diagnosis="Essential Hypertension", notes="Take after dinner", status="ACTIVE"
        )
        PrescriptionItem.objects.create(
            hospital=hosp1, prescription=rx, medicine=med1, medicine_name=med1.name, dosage="20mg", frequency="Once daily at night", duration_days=30, quantity_prescribed=30, quantity_dispensed=0
        )

        lab = LabTest.objects.create(
            hospital=hosp1, patient=patient1, ordered_by_doctor=doctor1, assigned_technician=h1_lab, appointment=appt, test_code="LIPID-01", test_name="Complete Lipid Profile", category="BIOCHEMISTRY", priority="ROUTINE", sample_status="COMPLETED", status="COMPLETED", fee=Decimal("850.00")
        )
        LabReport.objects.create(
            hospital=hosp1, lab_test=lab, patient=patient1, entered_by_user=h1_lab, result_summary="Total Cholesterol 184 mg/dL, LDL 102 mg/dL, HDL 48 mg/dL — within target range.", findings_json={"Total Cholesterol": "184 mg/dL", "LDL": "102 mg/dL", "HDL": "48 mg/dL"}, reference_range="Total < 200 mg/dL", is_abnormal=False, is_released=True, released_at=timezone.now()
        )

        inv = Invoice.objects.create(
            hospital=hosp1, patient=patient1, appointment=appt, invoice_number="INV-1-SEED001", subtotal_amount=Decimal("2050.00"), tax_amount=Decimal("0.00"), discount_amount=Decimal("0.00"), total_amount=Decimal("2050.00"), paid_amount=Decimal("2050.00"), status="PAID", created_by_user=h1_acct
        )
        InvoiceItem.objects.create(hospital=hosp1, invoice=inv, description="Cardiology Consultation", category="CONSULTATION", quantity=1, unit_price=Decimal("1200.00"), line_total=Decimal("1200.00"))
        InvoiceItem.objects.create(hospital=hosp1, invoice=inv, description="Complete Lipid Profile", category="LAB", quantity=1, unit_price=Decimal("850.00"), line_total=Decimal("850.00"))
        Payment.objects.create(
            hospital=hosp1, invoice=inv, patient=patient1, receipt_number="RCPT-1-SEED001", amount=Decimal("2050.00"), payment_method="SANDBOX_CARD", payment_mode="TEST_SANDBOX", transaction_reference=f"SBX-{uuid.uuid4().hex[:8].upper()}", status="COMPLETED", recorded_by_user=h1_acct, paid_at=timezone.now()
        )

        Notification.objects.create(
            hospital=hosp1, user=h1_pat_user, event_type="LAB_REPORT_READY", title="Lipid Profile Report Ready", message="Your Complete Lipid Profile report is released and available in Laboratory Reports.", channel="IN_APP", delivery_status="DELIVERED", idempotency_key="seed-notif-1"
        )
        PlatformSetting.objects.create(
            setting_key="maintenance_mode", setting_value={"enabled": False, "message": "All systems operational"}, description="Global platform maintenance toggle"
        )

        self.stdout.write(self.style.SUCCESS(f"Seeded dev data: super_admin={super_admin.email}, hospitals=[{hosp1.code}, {hosp2.code}]"))
