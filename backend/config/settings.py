"""Giggles Mail settings. Everything environment-specific comes from .env (see .env.example)."""
import os
from datetime import timedelta
from pathlib import Path

import dj_database_url

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_env_file(path: Path) -> None:
    """Tiny .env loader so we don't need python-dotenv. Existing env vars win."""
    if not path.exists():
        return
    for raw in path.read_text().splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_env_file(BASE_DIR / ".env")


def env(key, default=None):
    # A blank value in .env (e.g. "DATABASE_URL=") counts as "not set", so defaults still apply.
    value = os.environ.get(key)
    return default if value is None or value.strip() == "" else value


def env_bool(key, default=False):
    return str(env(key, str(default))).lower() in {"1", "true", "yes", "on"}


def env_list(key, default=""):
    return [item.strip() for item in env(key, default).split(",") if item.strip()]


DEBUG = env_bool("DEBUG", False)          # off unless you turn it on (backend/.env.example sets DEBUG=true for local work)
_DEV_KEY = "dev-only-insecure-key-change-me"
SECRET_KEY = env("SECRET_KEY", _DEV_KEY)
if not DEBUG and (SECRET_KEY == _DEV_KEY or SECRET_KEY.startswith("change-me") or len(SECRET_KEY) < 40):
    from django.core.exceptions import ImproperlyConfigured
    raise ImproperlyConfigured(
        "SECRET_KEY is missing or too weak for production. Set SECRET_KEY to a long random value (at least 40 characters), "
        "for example: python -c \"import secrets; print(secrets.token_urlsafe(64))\"")
def _bare_host(value):
    """api.example.com, whether it was typed as https://api.example.com/ or with spaces (a Render form is easy to mistype)."""
    return value.strip().removeprefix("https://").removeprefix("http://").split("/")[0]


ALLOWED_HOSTS = [h for h in (_bare_host(x) for x in env_list("ALLOWED_HOSTS", "localhost,127.0.0.1")) if h]
if env("RENDER_EXTERNAL_HOSTNAME"):          # Render tells every service its own *.onrender.com address
    ALLOWED_HOSTS.append(env("RENDER_EXTERNAL_HOSTNAME"))
# The Django admin site lives here. Change it (in backend/.env) to something only you know.
ADMIN_URL = env("ADMIN_URL", "admin/").strip("/") + "/"

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "corsheaders",
    "storages",
    "rest_framework_simplejwt.token_blacklist",
    "accounts",
    "cards",
    "wallet",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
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

DATABASES = {
    "default": dj_database_url.parse(
        env("DATABASE_URL", f"sqlite:///{BASE_DIR / 'db.sqlite3'}"),
        conn_max_age=600,
    )
}

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 8}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Africa/Nairobi"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STATICFILES_DIRS = [BASE_DIR / "static"]

MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

# --- File storage: local disk by default, Cloudflare R2 when USE_R2=true ---
USE_R2 = env_bool("USE_R2", False)
# True only if the API address is proxied through Cloudflare (orange cloud); decides which header tells visitors apart
BEHIND_CLOUDFLARE = env_bool("BEHIND_CLOUDFLARE", False)
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}
# Accept the media address with or without https:// (the storage library wants the bare host name)
R2_PUBLIC_DOMAIN = env("R2_PUBLIC_DOMAIN", "").strip().removeprefix("https://").removeprefix("http://").strip("/")
if USE_R2:
    STORAGES["default"] = {
        "BACKEND": "storages.backends.s3.S3Storage",
        "OPTIONS": {
            "bucket_name": env("R2_BUCKET_NAME"),
            "access_key": env("R2_ACCESS_KEY_ID"),
            "secret_key": env("R2_SECRET_ACCESS_KEY"),
            "endpoint_url": f"https://{env('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com",
            "region_name": "auto",
            "signature_version": "s3v4",
            "default_acl": None,
            "querystring_auth": False,
            "file_overwrite": False,
            # Public bucket domain (e.g. https://media.gigglesmail.com) so card links never expire
            "custom_domain": R2_PUBLIC_DOMAIN or None,
        },
    }
if DEBUG:
    STORAGES["staticfiles"] = {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ("accounts.auth.SeenJWTAuthentication",),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticated",),
    # Everything is rate limited per visitor (see accounts/apps.py for how a visitor is told apart behind Cloudflare)
    "DEFAULT_THROTTLE_CLASSES": ("rest_framework.throttling.AnonRateThrottle", "rest_framework.throttling.UserRateThrottle"),
    "DEFAULT_THROTTLE_RATES": {"anon": "120/min", "user": "300/min", "uploads": "40/hour", "auth": "20/min", "password_reset": "10/hour"},
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=30),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=30),
    "ROTATE_REFRESH_TOKENS": True,
    # Not blacklisted after each rotation (two open tabs refreshing together would log each other out), but every
    # refresh token is revocable: logging out, changing or resetting a password cancels them all.
    "BLACKLIST_AFTER_ROTATION": False,
    "UPDATE_LAST_LOGIN": True,
}

from corsheaders.defaults import default_headers

# The app tells the API its time zone so Kenyan visitors can be recognised when the host sends no country
CORS_ALLOW_HEADERS = (*default_headers, "x-timezone")
CORS_ALLOWED_ORIGINS = [o.rstrip("/") for o in env_list("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")]   # a trailing / would never match
CSRF_TRUSTED_ORIGINS = [o.rstrip("/") for o in env_list("CSRF_TRUSTED_ORIGINS", "http://localhost:5173")]

# Where the React app lives (used for Paystack callback + share links)
FRONTEND_URL = env("FRONTEND_URL", "http://localhost:5173").rstrip("/")
# Public URL of this Django API (used for the WhatsApp-friendly /s/<slug> share links)
BACKEND_PUBLIC_URL = env("BACKEND_PUBLIC_URL", "http://localhost:8000").rstrip("/")

# --- Paystack ---
PAYSTACK_SECRET_KEY = env("PAYSTACK_SECRET_KEY", "")
PAYSTACK_PUBLIC_KEY = env("PAYSTACK_PUBLIC_KEY", "")
PAYSTACK_CURRENCY = env("PAYSTACK_CURRENCY", "KES")
PAYSTACK_BASE_URL = "https://api.paystack.co"

# --- Email (Brevo transactional API). Without a key, password-reset links are only printed to the server log. ---
# "Continue with Google": the OAuth Web client ID from Google Cloud (it is public; there is no secret to store)
GOOGLE_CLIENT_ID = env("GOOGLE_CLIENT_ID", "")
BREVO_API_KEY = env("BREVO_API_KEY", "")
BREVO_SENDER_EMAIL = env("BREVO_SENDER_EMAIL", "")
BREVO_SENDER_NAME = env("BREVO_SENDER_NAME", "Giggles Mail")
# Second sender for passwords and other account mail (optional: falls back to BREVO_SENDER_EMAIL when empty)
BREVO_ACCOUNTS_EMAIL = env("BREVO_ACCOUNTS_EMAIL", "")
BREVO_ACCOUNTS_NAME = env("BREVO_ACCOUNTS_NAME", "")
PASSWORD_RESET_TIMEOUT = 60 * 60   # reset links work for one hour
# People outside Kenya see USD prices, but Paystack is always charged in KES (the price set in KES).
# This rate is only used to show a USD price for anything that has no USD price set by an admin.
USD_KES_RATE = float(env("USD_KES_RATE", "129"))

# --- Card token economy ---
# Tokens run out this many days after they are given (bought, a gift, a refund, ...)
TOKEN_EXPIRY_DAYS = int(env("TOKEN_EXPIRY_DAYS", "30"))
WELCOME_TOKENS = int(env("WELCOME_TOKENS", "2"))
VOICE_NOTE_TOKEN_COST = int(env("VOICE_NOTE_TOKEN_COST", "1"))
CUSTOM_MUSIC_TOKEN_COST = int(env("CUSTOM_MUSIC_TOKEN_COST", "1"))

# Upload limits (bytes)
MAX_PHOTO_BYTES = 6 * 1024 * 1024
MAX_VOICE_BYTES = 10 * 1024 * 1024
MAX_MUSIC_BYTES = 15 * 1024 * 1024
DATA_UPLOAD_MAX_MEMORY_SIZE = 16 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "loggers": {"wallet": {"handlers": ["console"], "level": "INFO"}},
}

# --- Production hardening (only when DEBUG is off) ---
if not DEBUG:
    # The API sits behind a proxy (Cloudflare / the host), which tells us the original scheme
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", True)
    SECURE_REDIRECT_EXEMPT = [r"^api/health/$"]      # hosts check health over plain http inside their network
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = int(env("SECURE_HSTS_SECONDS", str(60 * 60 * 24 * 365)))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = env_bool("SECURE_HSTS_INCLUDE_SUBDOMAINS", False)
    SECURE_HSTS_PRELOAD = False
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
    X_FRAME_OPTIONS = "DENY"
    SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin-allow-popups"

if not DEBUG and not USE_R2:
    import warnings
    warnings.warn("USE_R2 is off: uploaded photos and sounds are saved on this server's disk, which most hosts (Render included) "
                  "wipe on every deploy. Set USE_R2=true and the R2_* values.", stacklevel=1)
