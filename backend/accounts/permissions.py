from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import AuditLog, UserProfile


def get_user_role(user):
    if not user or not user.is_authenticated:
        return None
    if user.is_superuser:
        return UserProfile.Role.ADMIN
    profile = getattr(user, 'profile', None)
    if profile:
        return profile.role
    return UserProfile.Role.ADMIN if user.is_staff else UserProfile.Role.CASHIER


def is_admin_user(user):
    return get_user_role(user) == UserProfile.Role.ADMIN


def record_audit(user, action, resource='', details=None, request=None):
    ip = None
    if request:
        forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
        ip = forwarded.split(',')[0].strip() if forwarded else request.META.get('REMOTE_ADDR')
    AuditLog.objects.create(
        user=user if (user and user.is_authenticated) else None,
        action=action,
        resource=resource,
        details=details or {},
        ip_address=ip,
    )


class IsAdminRole(BasePermission):
    message = 'Administrator privileges are required for this action.'

    def has_permission(self, request, view):
        return is_admin_user(request.user)


class IsAdminOrReadOnly(BasePermission):
    message = 'Only administrators can modify this resource.'

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in SAFE_METHODS:
            return True
        return is_admin_user(request.user)
