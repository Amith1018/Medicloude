from django.conf import settings
from django.core.exceptions import ValidationError


def validate_upload_file(uploaded_file):
    name = getattr(uploaded_file, "name", "")
    if "." not in name:
        raise ValidationError("File must have a valid extension.")
    ext = name.rsplit(".", 1)[1].lower()
    if ext not in settings.ALLOWED_UPLOAD_EXTENSIONS:
        raise ValidationError("Unsupported file extension.")
    if uploaded_file.size > settings.MAX_UPLOAD_BYTES:
        raise ValidationError("File exceeds maximum 16 MB upload limit.")
