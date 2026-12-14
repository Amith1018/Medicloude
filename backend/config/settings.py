import json
import os
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent

DJANGO_ENV = os.getenv("DJANGO_ENV", "development")
IS_PRODUCTION = DJANGO_ENV == "production"


def _load_secrets_manager(secret_id: str, region: str) -> dict:
    if not secret_id:
        return {}
    try:
        import boto3
        client = boto3.client("secretsmanager", region_name=region)
        resp = client.get_secret_value(SecretId=secret_id)
        if resp.get("SecretString"):
            return json.loads(resp["SecretString"])
    except Exception:
        return {}
    return {}


AWS_REGION = os.getenv("AWS_REGION", "ap-south-1")
_SECRET_ID = os.getenv("AWS_SECRETS_MANAGER_SECRET_ID", "")
_SM_SECRETS = _load_secrets_manager(_SECRET_ID, AWS_REGION) if IS_PRODUCTION else {}

SECRET_KEY = _SM_SECRETS.get("SECRET_KEY") or os.getenv("SECRET_KEY", "django-insecure-dev-change-in-production")
JWT_SECRET_KEY = _SM_SECRETS.get("JWT_SECRET_KEY") or os.getenv("JWT_SECRET_KEY", SECRET_KEY)

DEBUG = os.getenv("DEBUG", "false" if IS_PRODUCTION else "true").lower() == "true"
ALLOWED_HOSTS = [
    h.strip()
    for h in (_SM_SECRETS.get("ALLOWED_HOSTS") or os.getenv("ALLOWED_HOSTS", "localhost,127.0.0.1,testserver")).split(",")
    if h.strip()
]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "django_filters",
    # MediCloude Domain Apps
    "apps.accounts",
    "apps.hospitals",
    "apps.departments",
    "apps.doctors",
    "apps.patients",
    "apps.appointments",
    "apps.admissions",
    "apps.laboratory",
    "apps.pharmacy",
    "apps.prescriptions",
    "apps.billing",
    "apps.notifications",
    "apps.analytics",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "common.middleware.SecurityHeadersMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Database Configuration (MySQL 8 / Amazon RDS MySQL in prod; SQLite fallback for local dev/test when DB_ENGINE=sqlite)
DB_ENGINE = _SM_SECRETS.get("DB_ENGINE") or os.getenv("DB_ENGINE", "sqlite" if not IS_PRODUCTION else "mysql")

if DB_ENGINE == "mysql":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.mysql",
            "NAME": _SM_SECRETS.get("DB_NAME") or os.getenv("DB_NAME", "medicloude_db"),
            "USER": _SM_SECRETS.get("DB_USER") or os.getenv("DB_USER", "medicloude_user"),
            "PASSWORD": _SM_SECRETS.get("DB_PASSWORD") or os.getenv("DB_PASSWORD", ""),
            "HOST": _SM_SECRETS.get("DB_HOST") or os.getenv("DB_HOST", "localhost"),
            "PORT": _SM_SECRETS.get("DB_PORT") or os.getenv("DB_PORT", "3306"),
            "OPTIONS": {
                "charset": "utf8mb4",
                "init_command": "SET sql_mode='STRICT_TRANS_TABLES'",
            },
            "CONN_MAX_AGE": 300,
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "instance" / "medicloude_django.db",
        }
    }

AUTH_USER_MODEL = "accounts.User"

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 12}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "apps.accounts.validators.MediCloudeStrongPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = Path(os.getenv("LOCAL_STORAGE_PATH", str(BASE_DIR / "instance" / "uploads")))

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "common.middleware.MediCloudeJWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    "DEFAULT_FILTER_BACKENDS": (
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ),
    "DEFAULT_PAGINATION_CLASS": "common.pagination.MediCloudePagination",
    "PAGE_SIZE": 20,
    "EXCEPTION_HANDLER": "common.exceptions.custom_exception_handler",
    "DEFAULT_THROTTLE_CLASSES": (
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ),
    "DEFAULT_THROTTLE_RATES": {
        "anon": "60/minute",
        "user": "240/minute",
        "login": "30/minute",
        "otp": "15/minute",
        "otp_verify": "30/minute",
        "password_reset": "15/minute",
        "register": "20/minute",
        "invitation": "30/minute",
    },
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=int(os.getenv("JWT_ACCESS_MINUTES", "30"))),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=int(os.getenv("JWT_REFRESH_DAYS", "7"))),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
    "ALGORITHM": "HS256",
    "SIGNING_KEY": JWT_SECRET_KEY,
    "AUTH_HEADER_TYPES": ("Bearer",),
    "JTI_CLAIM": "jti",
}

FRONTEND_URL = _SM_SECRETS.get("FRONTEND_URL") or os.getenv("FRONTEND_URL", "http://localhost:5173")
CORS_ALLOWED_ORIGINS = [
    o.strip()
    for o in (_SM_SECRETS.get("CORS_ALLOWED_ORIGINS") or os.getenv("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")).split(",")
    if o.strip()
]
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = [
    "accept",
    "authorization",
    "content-type",
    "origin",
    "x-csrftoken",
    "x-hospital-id",
    "x-requested-with",
]
CSRF_TRUSTED_ORIGINS = [
    o.strip()
    for o in (_SM_SECRETS.get("CSRF_TRUSTED_ORIGINS") or os.getenv("CSRF_TRUSTED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")).split(",")
    if o.strip()
]
USE_COOKIE_AUTH = os.getenv("USE_COOKIE_AUTH", "false").lower() == "true"
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "true" if IS_PRODUCTION else "false").lower() == "true"
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "Lax")

# AWS S3 & Direct Lambda Configuration (no SQS)
S3_BUCKET_NAME = _SM_SECRETS.get("S3_BUCKET_NAME") or os.getenv("S3_BUCKET_NAME", "")
AWS_SES_SENDER = _SM_SECRETS.get("AWS_SES_SENDER") or os.getenv("AWS_SES_SENDER", "noreply@medicloude.local")
AWS_LAMBDA_ENABLED = str(_SM_SECRETS.get("AWS_LAMBDA_ENABLED") or os.getenv("AWS_LAMBDA_ENABLED", "false")).lower() == "true"
AWS_LAMBDA_OTP_NAME = os.getenv("AWS_LAMBDA_OTP_NAME", "medicloude-otp")
AWS_LAMBDA_EMAIL_NAME = os.getenv("AWS_LAMBDA_EMAIL_NAME", "medicloude-email-notification")
AWS_LAMBDA_EVENT_NAME = os.getenv("AWS_LAMBDA_EVENT_NAME", "medicloude-event-notification")

# SMTP Email Configuration (supports EMAIL_* and MAIL_* aliases)
EMAIL_HOST = _SM_SECRETS.get("EMAIL_HOST") or os.getenv("EMAIL_HOST") or os.getenv("MAIL_SERVER", "")
EMAIL_PORT = int(_SM_SECRETS.get("EMAIL_PORT") or os.getenv("EMAIL_PORT") or os.getenv("MAIL_PORT", "587"))
EMAIL_USE_SSL = (os.getenv("EMAIL_USE_SSL") or os.getenv("MAIL_USE_SSL", "false")).lower() == "true"
EMAIL_USE_TLS = (
    False
    if EMAIL_USE_SSL
    else (os.getenv("EMAIL_USE_TLS") or os.getenv("MAIL_USE_TLS", "true")).lower() == "true"
)
EMAIL_HOST_USER = (
    _SM_SECRETS.get("EMAIL_HOST_USER")
    or os.getenv("EMAIL_HOST_USER")
    or os.getenv("MAIL_USERNAME", "")
)
EMAIL_HOST_PASSWORD = (
    _SM_SECRETS.get("EMAIL_HOST_PASSWORD")
    or os.getenv("EMAIL_HOST_PASSWORD")
    or os.getenv("MAIL_PASSWORD", "")
)
EMAIL_TIMEOUT = int(os.getenv("EMAIL_TIMEOUT", "10"))
DEFAULT_FROM_EMAIL = (
    _SM_SECRETS.get("DEFAULT_FROM_EMAIL")
    or os.getenv("DEFAULT_FROM_EMAIL")
    or os.getenv("MAIL_DEFAULT_SENDER")
    or AWS_SES_SENDER
    or "MediCloude <noreply@medicloude.local>"
)
_smtp_flag = os.getenv("SMTP_ENABLED", "").strip().lower()
if _smtp_flag in {"true", "1", "yes"}:
    SMTP_ENABLED = True
elif _smtp_flag in {"false", "0", "no"}:
    SMTP_ENABLED = False
else:
    SMTP_ENABLED = bool(EMAIL_HOST and EMAIL_HOST_USER and EMAIL_HOST_PASSWORD)

EMAIL_BACKEND = os.getenv(
    "EMAIL_BACKEND",
    "django.core.mail.backends.smtp.EmailBackend"
    if SMTP_ENABLED
    else "django.core.mail.backends.console.EmailBackend",
)

MAX_UPLOAD_BYTES = 16 * 1024 * 1024
ALLOWED_UPLOAD_EXTENSIONS = {"pdf", "png", "jpg", "jpeg", "doc", "docx", "txt"}

OTP_EXPIRY_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
INVITATION_EXPIRY_HOURS = 48

if IS_PRODUCTION:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = os.getenv("SECURE_SSL_REDIRECT", "true").lower() == "true"
    SECURE_REDIRECT_EXEMPT = [r"^health/?$", r"^ready/?$"]
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = os.getenv("SECURE_HSTS_PRELOAD", "true").lower() == "true"

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "structured": {
            "format": '{"timestamp":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","message":%(message)r}'
        }
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "structured",
        }
    },
    "root": {
        "handlers": ["console"],
        "level": "INFO",
    },
}
