from django.contrib import admin

from .models import AuditLog, StoreSettings, UserProfile


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ['user', 'role', 'phone', 'created_at']
    list_filter = ['role']
    search_fields = ['user__username', 'user__email', 'phone']


@admin.register(StoreSettings)
class StoreSettingsAdmin(admin.ModelAdmin):
    list_display = ['business_name', 'phone', 'email', 'currency', 'low_stock_threshold', 'updated_at']


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ['created_at', 'user', 'action', 'resource', 'ip_address']
    list_filter = ['action']
    search_fields = ['user__username', 'action', 'resource']
    readonly_fields = ['user', 'action', 'resource', 'details', 'ip_address', 'created_at']
