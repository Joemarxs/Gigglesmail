from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from . import email as mail
from .models import User
from .serializers import (ChangePasswordSerializer, DeleteAccountSerializer, EmailTokenSerializer, ForgotPasswordSerializer, GoogleSignInSerializer, LogoutSerializer,
                          RegisterSerializer, ResetPasswordSerializer, UserSerializer)
from .services import delete_user, revoke_sessions


class RegisterView(generics.GenericAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = RegisterSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        user.refresh_from_db()
        return Response(
            {"access": str(refresh.access_token), "refresh": str(refresh), "user": UserSerializer(user).data},
            status=status.HTTP_201_CREATED,
        )


class LoginView(TokenObtainPairView):
    serializer_class = EmailTokenSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class GoogleSignInView(generics.GenericAPIView):
    """Log in or sign up with Google. The browser sends the signed ID token Google gave it; we check it with Google's keys,
    so nobody can claim an email address that is not theirs. An existing account with the same email is signed in to."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    serializer_class = GoogleSignInSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        client_id = settings.GOOGLE_CLIENT_ID
        if not client_id:
            return Response({"detail": "Sign in with Google is not set up yet."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            info = verify_google_token(serializer.validated_data["credential"], client_id)
        except ValueError:
            return Response({"detail": "Google could not confirm who you are. Please try again."}, status=status.HTTP_401_UNAUTHORIZED)
        email = (info.get("email") or "").lower().strip()
        if not email or info.get("email_verified") is not True:
            return Response({"detail": "Your Google email address is not verified, so we can't use it."}, status=status.HTTP_401_UNAUTHORIZED)

        user = User.objects.filter(email=email).first()
        created = False
        if user is None:
            user = User.objects.create_user(email=email, password=None, display_name=(info.get("name") or "")[:80])
            user.set_unusable_password()
            user.save(update_fields=["password"])
            created = True
        elif not user.is_active:
            return Response({"detail": "This account has been suspended. Contact support if you think this is a mistake."},
                            status=status.HTTP_403_FORBIDDEN)
        elif not user.display_name and info.get("name"):
            user.display_name = info["name"][:80]
            user.save(update_fields=["display_name"])
        refresh = RefreshToken.for_user(user)
        user.refresh_from_db()
        return Response({"access": str(refresh.access_token), "refresh": str(refresh), "user": UserSerializer(user).data},
                        status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


def verify_google_token(credential, client_id):
    """The details Google vouches for, or ValueError. Kept separate so tests can stand in for Google."""
    from google.auth.transport import requests as google_requests
    from google.oauth2 import id_token
    return id_token.verify_oauth2_token(credential, google_requests.Request(), client_id)


class LogoutView(generics.GenericAPIView):
    """Cancels this device's refresh token, so a copied token cannot be used after logging out."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    serializer_class = LogoutSerializer

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            RefreshToken(serializer.validated_data["refresh"]).blacklist()
        except TokenError:
            pass                    # already expired or cancelled: nothing left to do
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class ChangePasswordView(generics.GenericAPIView):
    serializer_class = ChangePasswordSerializer

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        revoke_sessions(request.user)                  # every other device is signed out...
        refresh = RefreshToken.for_user(request.user)  # ...and this one carries on with fresh tokens
        return Response({"detail": "Password changed.", "access": str(refresh.access_token), "refresh": str(refresh)})


class ForgotPasswordView(generics.GenericAPIView):
    """Always answers the same way, so nobody can use it to find out who has an account."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    serializer_class = ForgotPasswordSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(email=serializer.validated_data["email"].lower().strip(), is_active=True).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            mail.send_password_reset(user, f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}")
        return Response({"detail": "If that email has an account, a reset link is on its way."})


class ResetPasswordView(generics.GenericAPIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    serializer_class = ResetPasswordSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])
        revoke_sessions(user)       # whoever else was signed in (maybe the reason for the reset) is signed out
        return Response({"detail": "Password changed. You can log in now."})


class DeleteAccountView(generics.GenericAPIView):
    serializer_class = DeleteAccountSerializer

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        delete_user(request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)
