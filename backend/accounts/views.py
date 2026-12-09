import hashlib
import secrets

from django.contrib.auth import authenticate, get_user_model
from django.core.mail import send_mail
from django.conf import settings
from django.utils import timezone
from django.contrib.auth.tokens import default_token_generator
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.utils.encoding import force_bytes

from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import AuditLog, EmailOtpChallenge, Notification, StoreSettings
from .notifications import send_whatsapp_message
from .permissions import IsAdminOrReadOnly, IsAdminRole, is_admin_user, record_audit
from .serializers import (
    AuditLogSerializer,
    ChangePasswordSerializer,
    NotificationSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    StoreSettingsSerializer,
    UserManageSerializer,
    UserSerializer,
)

User = get_user_model()


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        username = request.data.get('username', '').strip()
        password = request.data.get('password', '')
        user = authenticate(request=request, username=username, password=password)
        if not user:
            return Response({'detail': 'Invalid username or password.'}, status=status.HTTP_401_UNAUTHORIZED)

        profile = getattr(user, 'profile', None)
        if profile and profile.two_factor_enabled:
            if not user.email:
                return Response({'detail': 'Two-factor authentication requires an email address.'}, status=status.HTTP_400_BAD_REQUEST)

            code = f'{secrets.randbelow(900000) + 100000}'
            challenge = EmailOtpChallenge.objects.create(
                user=user,
                code_hash=hashlib.sha256(code.encode()).hexdigest(),
                expires_at=timezone.now() + timezone.timedelta(minutes=10),
            )
            EmailOtpChallenge.objects.filter(user=user, consumed=False).exclude(id=challenge.id).update(consumed=True)

            send_mail(
                subject='Your SmartStock POS login code',
                message=f'Your SmartStock POS verification code is {code}. It expires in 10 minutes.',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )

            email_name, email_domain = user.email.rsplit('@', 1)
            masked_email = f'{email_name[:2]}***@{email_domain}'
            record_audit(user, 'LOGIN_2FA_SENT', f'user:{user.id}', request=request)
            return Response({'requires_2fa': True, 'challenge_id': challenge.id, 'masked_email': masked_email})

        refresh = RefreshToken.for_user(user)
        record_audit(user, 'USER_LOGIN', f'user:{user.id}', request=request)
        return Response({'access': str(refresh.access_token), 'refresh': str(refresh)})


class VerifyLoginOtpView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        challenge_id = request.data.get('challenge_id')
        code = str(request.data.get('code', '')).strip()
        if not challenge_id or len(code) != 6 or not code.isdigit():
            return Response({'detail': 'Enter the 6-digit verification code.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            challenge = EmailOtpChallenge.objects.select_related('user').get(id=challenge_id)
        except EmailOtpChallenge.DoesNotExist:
            return Response({'detail': 'Verification code is invalid or expired.'}, status=status.HTTP_400_BAD_REQUEST)

        if challenge.consumed:
            return Response({'detail': 'Verification code is invalid or expired.'}, status=status.HTTP_400_BAD_REQUEST)
        if challenge.expires_at < timezone.now():
            challenge.consumed = True
            challenge.save(update_fields=['consumed'])
            return Response({'detail': 'Verification code has expired.'}, status=status.HTTP_400_BAD_REQUEST)
        if challenge.attempts >= 5:
            challenge.consumed = True
            challenge.save(update_fields=['consumed'])
            return Response({'detail': 'Too many incorrect attempts.'}, status=status.HTTP_400_BAD_REQUEST)

        code_hash = hashlib.sha256(code.encode()).hexdigest()
        if secrets.compare_digest(code_hash, challenge.code_hash):
            challenge.consumed = True
            challenge.save(update_fields=['consumed'])
            refresh = RefreshToken.for_user(challenge.user)
            record_audit(challenge.user, 'USER_LOGIN_2FA', f'user:{challenge.user.id}', request=request)
            return Response({'access': str(refresh.access_token), 'refresh': str(refresh)})

        challenge.attempts += 1
        challenge.save(update_fields=['attempts'])
        return Response({'detail': 'Verification code is incorrect.'}, status=status.HTTP_400_BAD_REQUEST)


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        record_audit(user, 'USER_REGISTER', f'user:{user.id}', request=request)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except TokenError:
                pass
        record_audit(request.user, 'USER_LOGOUT', f'user:{request.user.id}', request=request)
        return Response({'detail': 'Logged out successfully.'}, status=status.HTTP_200_OK)


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.select_related('profile').order_by('id')
    serializer_class = UserManageSerializer
    permission_classes = [IsAdminRole]

    def perform_create(self, serializer):
        user = serializer.save()
        record_audit(self.request.user, 'USER_CREATE', f'user:{user.id}', {'username': user.username}, self.request)

    def perform_update(self, serializer):
        user = serializer.save()
        record_audit(self.request.user, 'USER_UPDATE', f'user:{user.id}', {'username': user.username}, self.request)

    def perform_destroy(self, instance):
        if instance.id == self.request.user.id:
            from rest_framework.exceptions import ValidationError
            raise ValidationError({'detail': 'You cannot delete your own account.'})
        username = instance.username
        user_id = instance.id
        instance.delete()
        record_audit(self.request.user, 'USER_DELETE', f'user:{user_id}', {'username': username}, self.request)


class StoreSettingsView(APIView):
    permission_classes = [IsAdminOrReadOnly]

    def get(self, request):
        settings_obj = StoreSettings.get_solo()
        return Response(StoreSettingsSerializer(settings_obj).data)

    def put(self, request):
        settings_obj = StoreSettings.get_solo()
        serializer = StoreSettingsSerializer(settings_obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        record_audit(request.user, 'SETTINGS_UPDATE', 'store_settings:1', request=request)
        return Response(serializer.data)

    def patch(self, request):
        return self.put(request)


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AuditLog.objects.select_related('user').all()
    serializer_class = AuditLogSerializer
    permission_classes = [IsAdminRole]


class NotificationViewSet(viewsets.ModelViewSet):
    queryset = Notification.objects.all()
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_queryset(self):
        qs = super().get_queryset()
        if is_admin_user(self.request.user):
            return qs.filter(Q(recipient=self.request.user) | Q(recipient__isnull=True))
        return qs.filter(recipient=self.request.user)

    @action(detail=True, methods=['post'], url_path='mark-read')
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.save(update_fields=['is_read'])
        return Response(NotificationSerializer(notif).data)

    @action(detail=False, methods=['post'], url_path='mark-all-read')
    def mark_all_read(self, request):
        self.get_queryset().filter(is_read=False).update(is_read=True)
        return Response({'detail': 'All notifications marked as read.'})

    @action(detail=False, methods=['post'], url_path='send-whatsapp')
    def send_whatsapp(self, request):
        if not is_admin_user(request.user):
            return Response({'detail': 'Admin privileges required.'}, status=status.HTTP_403_FORBIDDEN)
        phone = str(request.data.get('phone', '')).strip()
        message = str(request.data.get('message', '')).strip()
        if not phone or not message:
            return Response({'detail': 'Phone and message are required.'}, status=status.HTTP_400_BAD_REQUEST)
        result = send_whatsapp_message(phone, message)
        return Response({'status': result})

    @action(detail=False, methods=['post'], url_path='password-reset')
    def password_reset(self, request):
        form = PasswordResetForm(data=request.data)
        if form.is_valid():
            form.save(
                request=request,
                use_https=request.is_secure(),
                email_template_name='registration/password_reset_email.html',
                subject_template_name='registration/password_reset_subject.txt',
                extra_email_context={'frontend_base_url': settings.FRONTEND_BASE_URL},
            )
            return Response({'detail': 'Password reset e-mail has been sent.'})
        return Response(form.errors, status=status.HTTP_400_BAD_REQUEST)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save(update_fields=['password'])
        record_audit(request.user, 'PASSWORD_CHANGE', f'user:{request.user.id}', request=request)
        return Response({'detail': 'Password changed successfully.'})


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email'].strip().lower()
        user = User.objects.filter(email__iexact=email, is_active=True).first()

        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_url = f'{settings.FRONTEND_BASE_URL}/#/authentication/change-password/{uid}/{token}/'
            send_mail(
                subject='SmartStock POS password reset',
                message=(
                    'You requested a password reset for your SmartStock POS account.\n\n'
                    f'Open this link to choose a new password:\n{reset_url}\n\n'
                    'If you did not request this, ignore this email.'
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
            record_audit(user, 'PASSWORD_RESET_REQUEST', f'user:{user.id}', request=request)

        return Response({'detail': 'If the email exists, password reset instructions have been sent.'})


class ResendLoginOtpView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        challenge_id = request.data.get('challenge_id')
        try:
            old_challenge = EmailOtpChallenge.objects.select_related('user').get(id=challenge_id)
        except EmailOtpChallenge.DoesNotExist:
            return Response({'detail': 'Login verification session is invalid.'}, status=status.HTTP_400_BAD_REQUEST)

        if old_challenge.consumed:
            return Response({'detail': 'Login verification session is no longer active.'}, status=status.HTTP_400_BAD_REQUEST)

        user = old_challenge.user
        old_challenge.consumed = True
        old_challenge.save(update_fields=['consumed'])

        code = f'{secrets.randbelow(900000) + 100000}'
        challenge = EmailOtpChallenge.objects.create(
            user=user,
            code_hash=hashlib.sha256(code.encode()).hexdigest(),
            expires_at=timezone.now() + timezone.timedelta(minutes=10),
        )
        send_mail(
            subject='Your new SmartStock POS login code',
            message=f'Your SmartStock POS verification code is {code}. It expires in 10 minutes.',
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
        email_name, email_domain = user.email.rsplit('@', 1)
        return Response({'challenge_id': challenge.id, 'masked_email': f'{email_name[:2]}***@{email_domain}'})


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        uidb64 = request.data.get('uidb64') or request.data.get('uid', '')
        token = request.data.get('token', '')
        new_password = request.data.get('new_password', '')
        confirm_password = request.data.get('confirm_password', '')

        if new_password != confirm_password:
            return Response({'confirm_password': ['Passwords do not match.']}, status=status.HTTP_400_BAD_REQUEST)

        try:
            uid = urlsafe_base64_decode(uidb64).decode()
            user = User.objects.get(pk=uid)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist, UnicodeDecodeError):
            return Response({'detail': 'Password reset link is invalid.'}, status=status.HTTP_400_BAD_REQUEST)

        if not default_token_generator.check_token(user, token):
            return Response({'detail': 'Password reset link is invalid or has expired.'}, status=status.HTTP_400_BAD_REQUEST)

        form = SetPasswordForm(user, {'new_password1': new_password, 'new_password2': confirm_password})
        if not form.is_valid():
            return Response(form.errors, status=status.HTTP_400_BAD_REQUEST)

        form.save()
        record_audit(user, 'PASSWORD_RESET', f'user:{user.id}', request=request)
        return Response({'detail': 'Password reset successfully.'})
