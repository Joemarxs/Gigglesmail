from django.contrib.auth import password_validation
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from django.contrib.auth.tokens import default_token_generator
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import User


class UserSerializer(serializers.ModelSerializer):
    token_balance = serializers.SerializerMethodField()
    has_password = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "email", "display_name", "phone", "token_balance", "is_staff", "has_password")
        read_only_fields = ("id", "email", "token_balance", "is_staff", "has_password")

    def get_has_password(self, obj):
        return obj.has_usable_password()     # false for people who only ever signed in with Google

    def get_token_balance(self, obj):
        from wallet.services import get_wallet   # also takes off tokens that have expired
        return get_wallet(obj).balance


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    display_name = serializers.CharField(max_length=80, required=False, allow_blank=True)

    def validate_email(self, value):
        value = value.lower().strip()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email already exists. Log in instead.")
        return value

    def validate(self, attrs):
        password_validation.validate_password(attrs["password"], User(email=attrs["email"]))
        return attrs

    def create(self, validated):
        return User.objects.create_user(
            email=validated["email"],
            password=validated["password"],
            display_name=validated.get("display_name", ""),
        )


class EmailTokenSerializer(TokenObtainPairSerializer):
    username_field = "email"

    def validate(self, attrs):
        attrs["email"] = attrs.get("email", "").lower().strip()
        try:
            data = super().validate(attrs)
        except AuthenticationFailed:
            # Say so plainly when the right password was given to a suspended account
            person = User.objects.filter(email=attrs["email"], is_active=False).first()
            if person and person.check_password(attrs.get("password", "")):
                raise AuthenticationFailed("This account has been suspended. Contact support if you think this is a mistake.")
            raise
        data["user"] = UserSerializer(self.user).data
        return data


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_current_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("That isn't your current password.")
        return value

    def validate(self, attrs):
        password_validation.validate_password(attrs["new_password"], self.context["request"].user)
        return attrs


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate(self, attrs):
        bad = serializers.ValidationError({"detail": "This link has expired or was already used. Ask for a new one."})
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(attrs["uid"])), is_active=True)
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            raise bad
        if not default_token_generator.check_token(user, attrs["token"]):
            raise bad
        password_validation.validate_password(attrs["new_password"], user)
        attrs["user"] = user
        return attrs


class DeleteAccountSerializer(serializers.Serializer):
    """Password accounts confirm with the password; Google-only accounts (no password) type their email address instead."""
    password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    confirm_email = serializers.CharField(write_only=True, required=False, allow_blank=True)

    def validate(self, attrs):
        user = self.context["request"].user
        if user.is_staff:
            raise serializers.ValidationError({"password": "Admin accounts can't be deleted here. Ask another admin to remove it."})
        if user.has_usable_password():
            if not user.check_password(attrs.get("password", "")):
                raise serializers.ValidationError({"password": "That isn't your password."})
        elif (attrs.get("confirm_email") or "").strip().lower() != user.email:
            raise serializers.ValidationError({"confirm_email": "Type your email address exactly to confirm."})
        return attrs


class GoogleSignInSerializer(serializers.Serializer):
    credential = serializers.CharField(write_only=True)


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField(write_only=True)
