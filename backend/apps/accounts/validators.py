import re
from django.contrib.auth.password_validation import CommonPasswordValidator
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

COMMON_COMPROMISED_PASSWORDS = frozenset(
    {
        "medicloud@2026!secure",
        "medicloude@2026!secure",
        "password1234",
        "password@1234",
        "password1234!",
        "qwerty123456",
        "qwerty@12345",
        "qwerty123456!",
        "letmein@12345",
        "welcome@12345",
        "changeme@1234",
        "admin@123456",
        "admin123456!",
        "hospital@1234",
        "123456789012",
        "123456789012a!",
    }
)

GENERIC_PERSONAL_TOKENS = frozenset(
    {
        "admin",
        "staff",
        "user",
        "doctor",
        "patient",
        "hospital",
        "clinic",
        "test",
        "demo",
        "medicloude",
    }
)

_common_validator = CommonPasswordValidator()


def validate_strong_password_rules(
    value: str,
    *,
    email: str | None = None,
    full_name: str | None = None,
    phone: str | None = None,
) -> str:
    """Validate MediCloude's 12+ character password policy and reject common/personal passwords."""
    if not value or len(value) < 12:
        raise serializers.ValidationError("Password must be at least 12 characters long.")
    if not re.search(r"[A-Z]", value):
        raise serializers.ValidationError("Password must contain at least one uppercase letter.")
    if not re.search(r"[a-z]", value):
        raise serializers.ValidationError("Password must contain at least one lowercase letter.")
    if not re.search(r"\d", value):
        raise serializers.ValidationError("Password must contain at least one number.")
    if not re.search(r"[^A-Za-z0-9]", value):
        raise serializers.ValidationError("Password must contain at least one special character.")

    lowered = value.lower()
    if lowered in COMMON_COMPROMISED_PASSWORDS:
        raise serializers.ValidationError("This password is too common or compromised. Choose a unique password.")

    try:
        _common_validator.validate(value)
    except DjangoValidationError as exc:
        raise serializers.ValidationError(exc.messages[0]) from exc

    personal_tokens = []
    if email and "@" in email:
        local = email.strip().lower().split("@", 1)[0]
        if len(local) >= 4 and local not in GENERIC_PERSONAL_TOKENS:
            personal_tokens.append(local)

    if full_name:
        for token in re.split(r"[^a-zA-Z0-9]+", full_name.strip().lower()):
            if len(token) >= 4 and token not in GENERIC_PERSONAL_TOKENS:
                personal_tokens.append(token)

    if phone:
        digits = re.sub(r"\D", "", phone)
        if len(digits) >= 6:
            personal_tokens.append(digits[-6:])
            if len(digits) >= 8:
                personal_tokens.append(digits)

    for token in personal_tokens:
        if token and token in lowered:
            raise serializers.ValidationError(
                "Password must not contain your name, email, or mobile number."
            )

    return value


class MediCloudeStrongPasswordValidator:
    """Django AUTH_PASSWORD_VALIDATORS-compatible strong password policy."""

    def validate(self, password, user=None):
        email = getattr(user, "email", None) if user else None
        full_name = getattr(user, "full_name", None) if user else None
        phone = getattr(user, "phone", None) if user else None
        try:
            validate_strong_password_rules(
                password,
                email=email,
                full_name=full_name,
                phone=phone,
            )
        except serializers.ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else str(exc.detail)
            raise DjangoValidationError(str(detail), code="password_too_weak") from exc

    def get_help_text(self):
        return (
            "Your password must be at least 12 characters long and include uppercase, "
            "lowercase, numeric, and special characters without common or personal terms."
        )
