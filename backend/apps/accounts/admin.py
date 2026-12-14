from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from apps.accounts.models import HospitalMembership, Invitation, OTPVerification, User, UserSession


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ("email", "full_name", "is_super_admin", "is_email_verified", "status", "created_at")
    list_filter = ("status", "is_super_admin", "is_email_verified")
    search_fields = ("email", "full_name", "phone")
    ordering = ("-id",)
    readonly_fields = ("last_login", "created_at", "updated_at")
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Profile", {"fields": ("full_name", "phone", "avatar_url")}),
        ("Access & Status", {"fields": ("status", "is_super_admin", "is_email_verified", "is_phone_verified", "is_staff", "is_superuser", "is_active")}),
        ("Security", {"fields": ("failed_login_attempts", "locked_until", "last_login", "created_at", "updated_at")}),
    )
    add_fieldsets = (
        (None, {"classes": ("wide",), "fields": ("email", "full_name", "password1", "password2", "is_super_admin")}),
    )


@admin.register(HospitalMembership)
class HospitalMembershipAdmin(admin.ModelAdmin):
    list_display = ("user", "hospital", "role", "is_active", "is_primary", "created_at")
    list_filter = ("role", "is_active", "hospital")
    search_fields = ("user__email", "hospital__name", "hospital__code")


@admin.register(Invitation)
class InvitationAdmin(admin.ModelAdmin):
    list_display = ("email", "full_name", "hospital", "role", "status", "expires_at")
    list_filter = ("status", "role", "hospital")
    search_fields = ("email", "full_name")
    readonly_fields = ("token_hash", "accepted_at", "created_at")


@admin.register(UserSession)
class UserSessionAdmin(admin.ModelAdmin):
    list_display = ("user", "active_hospital", "ip_address", "is_revoked", "expires_at", "created_at")
    list_filter = ("is_revoked",)
    readonly_fields = ("jti", "refresh_jti", "created_at")


@admin.register(OTPVerification)
class OTPVerificationAdmin(admin.ModelAdmin):
    list_display = ("target", "channel", "purpose", "attempts", "is_used", "expires_at")
    list_filter = ("channel", "purpose", "is_used")
    readonly_fields = ("otp_hash", "created_at")
