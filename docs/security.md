# MediCloude Security Architecture (Django + DRF)

1. **Password Hashing:** Django `Argon2PasswordHasher` (`argon2-cffi`) primary hasher.
2. **JWT Authentication & Token Rotation:** `djangorestframework-simplejwt` with `ROTATE_REFRESH_TOKENS=True`, `BLACKLIST_AFTER_ROTATION=True`, and session tracking in `UserSession` (`jti` revocation on logout/password reset).
3. **Rate Limiting & Lockout:** DRF `ScopedRateThrottle` on login and OTP endpoints + automatic 15-minute lockout after 5 consecutive failed login attempts.
4. **Tenant Isolation:** `MediCloudeJWTAuthentication` and `require_roles` validate active `HospitalMembership` and active hospital status on every request; forged `X-Hospital-Id` headers are rejected with `401/403`.
5. **Concurrent Integrity:** Appointment booking, bed admissions, medication dispensing, and invoice payments execute inside `transaction.atomic()` with row-level `select_for_update()`.
6. **Document Security:** Private S3 bucket (`AES256` encryption, blocked public access), file extension & 16 MB size validation, and short-lived presigned URLs gated by hospital + patient ownership checks.
7. **PHI & Secret Redaction:** `redact_sensitive()` masks passwords, OTPs, tokens, and clinical text in structured logs; production secrets load via AWS Secrets Manager (`ap-south-1`).
