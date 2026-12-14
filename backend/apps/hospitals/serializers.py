from rest_framework import serializers
from apps.hospitals.models import Hospital, PlatformSetting


class HospitalSerializer(serializers.ModelSerializer):
    settings = serializers.JSONField(source="settings_json", required=False)

    class Meta:
        model = Hospital
        fields = [
            "id",
            "code",
            "name",
            "email",
            "phone",
            "address",
            "city",
            "state",
            "country",
            "postal_code",
            "registration_number",
            "status",
            "subscription_plan",
            "subscription_status",
            "max_users",
            "settings",
            "created_at",
        ]


class HospitalRegisterSerializer(serializers.Serializer):
    code = serializers.CharField(min_length=2, max_length=32)
    name = serializers.CharField(min_length=3, max_length=200)
    email = serializers.EmailField()
    phone = serializers.CharField(min_length=7, max_length=32)
    address = serializers.CharField()
    city = serializers.CharField()
    state = serializers.CharField()
    country = serializers.CharField(default="India")
    postal_code = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    registration_number = serializers.CharField()
    subscription_plan = serializers.CharField(default="ENTERPRISE")
    max_users = serializers.IntegerField(default=250)
    status = serializers.ChoiceField(choices=["PENDING", "ACTIVE", "SUSPENDED"], default="ACTIVE")
    admin_email = serializers.EmailField(required=False, allow_blank=True, allow_null=True)
    admin_name = serializers.CharField(required=False, allow_blank=True, allow_null=True)


class PlatformSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlatformSetting
        fields = ["id", "setting_key", "setting_value", "description", "updated_at"]
