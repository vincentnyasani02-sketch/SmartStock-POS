from django.contrib.auth import get_user_model
from django.contrib.auth.forms import PasswordResetForm
from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import AuditLog, Notification, StoreSettings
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


class LoginView(TokenObtainPairView):
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            user = User.objects.filter(username=request.data.get('username')).first()
            if user:
                record_audit(user, 'USER_LOGIN', f'user:{user.id}', request=request)
        return response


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
            form.save(request=request, use_https=request.is_secure())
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
        form = PasswordResetForm({'email': serializer.validated_data['email']})
        if form.is_valid():
            form.save(request=request, use_https=request.is_secure())
        return Response({'detail': 'If the email exists, password reset instructions have been sent.'})
