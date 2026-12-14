from rest_framework import serializers
from apps.accounts.validators import validate_strong_password_rules


def _validate_strong_password(value: str) -> str:
    return validate_strong_password_rules(value)


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(min_length=6)
    hospital_id = serializers.IntegerField(required=False, allow_null=True)
    remember_me = serializers.BooleanField(required=False, default=False)


class PatientRegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(min_length=2, max_length=150)
    email = serializers.EmailField()
    phone = serializers.CharField(min_length=7, max_length=32)
    password = serializers.CharField(min_length=12, max_length=128, validators=[_validate_strong_password])
    hospital_id = serializers.IntegerField(required=False, allow_null=True)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    gender = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    blood_group = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    address = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    terms_accepted = serializers.BooleanField(required=False, default=True)

    def validate_terms_accepted(self, value):
        if value is False:
            raise serializers.ValidationError("You must accept the Terms of Service and Privacy Policy.")
        return value

    def validate(self, attrs):
        try:
            validate_strong_password_rules(
                attrs["password"],
                email=attrs.get("email"),
                full_name=attrs.get("full_name"),
                phone=attrs.get("phone"),
            )
        except serializers.ValidationError as exc:
            raise serializers.ValidationError({"password": exc.detail}) from exc
        return attrs


class OTPSendSerializer(serializers.Serializer):
    target = serializers.CharField(min_length=4, max_length=255, required=False)
    email = serializers.EmailField(required=False)
    channel = serializers.ChoiceField(choices=["EMAIL", "SMS"], default="EMAIL")
    purpose = serializers.ChoiceField(choices=["EMAIL_VERIFY", "PASSWORD_RESET", "LOGIN_OTP"], default="EMAIL_VERIFY")

    def validate(self, attrs):
        target = attrs.get("target") or attrs.get("email")
        if not target:
            raise serializers.ValidationError({"target": "Email or target contact is required."})
        attrs["target"] = target.strip().lower()
        attrs.pop("email", None)
        return attrs


class OTPVerifySerializer(serializers.Serializer):
    target = serializers.CharField(required=False)
    email = serializers.EmailField(required=False)
    otp_code = serializers.CharField(min_length=4, max_length=12)
    purpose = serializers.ChoiceField(choices=["EMAIL_VERIFY", "PASSWORD_RESET", "LOGIN_OTP"], default="EMAIL_VERIFY")

    def validate(self, attrs):
        target = attrs.get("target") or attrs.get("email")
        if not target:
            raise serializers.ValidationError({"target": "Email or target contact is required."})
        attrs["target"] = target.strip().lower()
        attrs.pop("email", None)
        return attrs


class ResetPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp_code = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    reset_token = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    new_password = serializers.CharField(min_length=12, max_length=128, validators=[_validate_strong_password])

    def validate(self, attrs):
        otp = (attrs.get("otp_code") or "").strip()
        token = (attrs.get("reset_token") or "").strip()
        if not otp and not token:
            raise serializers.ValidationError("Either otp_code or reset_token is required.")
        attrs["otp_code"] = otp or None
        attrs["reset_token"] = token or None
        try:
            validate_strong_password_rules(attrs["new_password"], email=attrs.get("email"))
        except serializers.ValidationError as exc:
            raise serializers.ValidationError({"new_password": exc.detail}) from exc
        return attrs


class InvitationCreateSerializer(serializers.Serializer):
    email = serializers.EmailField()
    full_name = serializers.CharField(min_length=2, max_length=150)
    role = serializers.ChoiceField(
        choices=["HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "LAB_TECHNICIAN", "PHARMACIST", "ACCOUNTANT"]
    )
    department_id = serializers.IntegerField(required=False, allow_null=True)
    specialization = serializers.CharField(required=False, allow_blank=True, allow_null=True)


class InvitationValidateSerializer(serializers.Serializer):
    token = serializers.CharField(min_length=8)


class InvitationAcceptSerializer(serializers.Serializer):
    token = serializers.CharField()
    password = serializers.CharField(min_length=12, max_length=128, validators=[_validate_strong_password])
    phone = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    license_number = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    qualification = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    def validate(self, attrs):
        try:
            validate_strong_password_rules(attrs["password"], phone=attrs.get("phone"))
        except serializers.ValidationError as exc:
            raise serializers.ValidationError({"password": exc.detail}) from exc
        return attrs


class StaffCreateSerializer(serializers.Serializer):
    full_name = serializers.CharField(min_length=2, max_length=150)
    email = serializers.EmailField()
    phone = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    role = serializers.ChoiceField(
        choices=["HOSPITAL_ADMIN", "DOCTOR", "RECEPTIONIST", "LAB_TECHNICIAN", "PHARMACIST", "ACCOUNTANT"]
    )
    password = serializers.CharField(min_length=12, max_length=128, validators=[_validate_strong_password])
    hospital_id = serializers.IntegerField(required=False, allow_null=True)
    department_id = serializers.IntegerField(required=False, allow_null=True)
    specialization = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    license_number = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    qualification = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    experience_years = serializers.IntegerField(required=False, min_value=0, max_value=80, default=0)
    consultation_fee = serializers.DecimalField(required=False, max_digits=10, decimal_places=2, default=500)

    def validate(self, attrs):
        try:
            validate_strong_password_rules(
                attrs["password"],
                email=attrs.get("email"),
                full_name=attrs.get("full_name"),
                phone=attrs.get("phone"),
            )
        except serializers.ValidationError as exc:
            raise serializers.ValidationError({"password": exc.detail}) from exc
        return attrs
