from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from common.models import SoftDeleteModel, TimeStampedModel

ROLES = (
    ("SUPER_ADMIN", "Super Admin"),
    ("HOSPITAL_ADMIN", "Hospital Admin"),
    ("DOCTOR", "Doctor"),
    ("RECEPTIONIST", "Receptionist"),
    ("LAB_TECHNICIAN", "Lab Technician"),
    ("PHARMACIST", "Pharmacist"),
    ("ACCOUNTANT", "Accountant"),
    ("PATIENT", "Patient"),
)

STAFF_ROLES = (
    "HOSPITAL_ADMIN",
    "DOCTOR",
    "RECEPTIONIST",
    "LAB_TECHNICIAN",
    "PHARMACIST",
    "ACCOUNTANT",
)


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Email address is required")
        email = self.normalize_email(email).lower()
        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_super_admin", True)
        extra_fields.setdefault("is_email_verified", True)
        extra_fields.setdefault("status", "ACTIVE")
        extra_fields.setdefault("full_name", "Platform Super Admin")
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin, SoftDeleteModel):
    STATUS_CHOICES = (
        ("ACTIVE", "Active"),
        ("PENDING_VERIFICATION", "Pending Verification"),
        ("SUSPENDED", "Suspended"),
    )

    email = models.EmailField(max_length=255, unique=True, db_index=True)
    phone = models.CharField(max_length=32, null=True, blank=True, db_index=True)
    full_name = models.CharField(max_length=150)
    avatar_url = models.CharField(max_length=500, null=True, blank=True)
    is_super_admin = models.BooleanField(default=False)
    is_email_verified = models.BooleanField(default=False)
    is_phone_verified = models.BooleanField(default=False)
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default="ACTIVE", db_index=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    failed_login_attempts = models.IntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    class Meta:
        db_table = "users"
        ordering = ["-id"]

    def __str__(self):
        return self.email


class HospitalMembership(TimeStampedModel):
    user = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="memberships")
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="memberships")
    role = models.CharField(max_length=32, choices=ROLES, db_index=True)
    department = models.ForeignKey("departments.Department", on_delete=models.SET_NULL, null=True, blank=True)
    is_active = models.BooleanField(default=True)
    is_primary = models.BooleanField(default=False)

    class Meta:
        db_table = "hospital_memberships"
        constraints = [
            models.UniqueConstraint(fields=["user", "hospital"], name="uq_user_hospital_membership"),
        ]

    def __str__(self):
        return f"{self.user.email} -> {self.hospital.code} ({self.role})"


class UserSession(TimeStampedModel):
    user = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="sessions")
    jti = models.CharField(max_length=64, unique=True, db_index=True)
    refresh_jti = models.CharField(max_length=64, unique=True, null=True, blank=True, db_index=True)
    active_hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.SET_NULL, null=True, blank=True)
    ip_address = models.CharField(max_length=64, null=True, blank=True)
    user_agent = models.CharField(max_length=255, null=True, blank=True)
    expires_at = models.DateTimeField()
    is_revoked = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = "user_sessions"
        ordering = ["-id"]


class Invitation(TimeStampedModel):
    STATUS_CHOICES = (
        ("PENDING", "Pending"),
        ("ACCEPTED", "Accepted"),
        ("EXPIRED", "Expired"),
        ("REVOKED", "Revoked"),
    )

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="invitations")
    invited_by_user = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True, blank=True)
    email = models.EmailField(max_length=255, db_index=True)
    full_name = models.CharField(max_length=150)
    role = models.CharField(max_length=32, choices=ROLES)
    department = models.ForeignKey("departments.Department", on_delete=models.SET_NULL, null=True, blank=True)
    specialization = models.CharField(max_length=150, null=True, blank=True)
    token_hash = models.CharField(max_length=128, unique=True, db_index=True)
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default="PENDING")
    expires_at = models.DateTimeField()
    accepted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "invitations"
        ordering = ["-id"]


class OTPVerification(TimeStampedModel):
    user = models.ForeignKey("accounts.User", on_delete=models.CASCADE, null=True, blank=True)
    target = models.CharField(max_length=255, db_index=True)
    channel = models.CharField(max_length=16, default="EMAIL")
    purpose = models.CharField(max_length=32)
    otp_hash = models.CharField(max_length=128)
    attempts = models.IntegerField(default=0)
    max_attempts = models.IntegerField(default=5)
    is_used = models.BooleanField(default=False)
    expires_at = models.DateTimeField()

    class Meta:
        db_table = "otp_verifications"
        ordering = ["-id"]
