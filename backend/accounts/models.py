from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import models
from django.db.models.signals import post_save
from django.dispatch import receiver


class UserProfile(models.Model):
    class Role(models.TextChoices):
        ADMIN = 'ADMIN', 'Admin'
        CASHIER = 'CASHIER', 'Cashier'

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile',
    )
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CASHIER)
    phone = models.CharField(max_length=20, blank=True)
    two_factor_enabled = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.user.username} ({self.role})'


@receiver(post_save, sender=get_user_model())
def ensure_user_profile(sender, instance, created, **kwargs):
    if created:
        default_role = (
            UserProfile.Role.ADMIN
            if (instance.is_superuser or instance.is_staff)
            else UserProfile.Role.CASHIER
        )
        UserProfile.objects.get_or_create(user=instance, defaults={'role': default_role, 'two_factor_enabled': True})


class EmailOtpChallenge(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='email_otp_challenges',
    )
    code_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    consumed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'OTP challenge for {self.user.username}'


class StoreSettings(models.Model):
    business_name = models.CharField(max_length=200, default='SmartStock POS')
    tagline = models.CharField(max_length=255, default='Smart Business. Smarter Inventory.')
    phone = models.CharField(max_length=30, default='+254 700 000 000')
    email = models.EmailField(default='info@smartstockpos.co.ke')
    address = models.CharField(max_length=255, default='Nairobi, Kenya')
    kra_pin = models.CharField(max_length=30, blank=True)
    currency = models.CharField(max_length=10, default='KES')
    low_stock_threshold = models.PositiveIntegerField(default=5)
    receipt_footer = models.CharField(
        max_length=255,
        default='Thank you for shopping with us!',
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = 'Store settings'

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return self.business_name


class AuditLog(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='audit_logs',
    )
    action = models.CharField(max_length=100, db_index=True)
    resource = models.CharField(max_length=100, blank=True)
    details = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.action} by {self.user or "system"} @ {self.created_at}'


class Notification(models.Model):
    class Category(models.TextChoices):
        LOW_STOCK = 'LOW_STOCK', 'Low Stock'
        PAYMENT_ALERT = 'PAYMENT_ALERT', 'Payment Alert'
        SYSTEM = 'SYSTEM', 'System'

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notifications',
    )
    category = models.CharField(max_length=20, choices=Category.choices, default=Category.SYSTEM)
    title = models.CharField(max_length=150)
    message = models.TextField()
    is_read = models.BooleanField(default=False, db_index=True)
    whatsapp_status = models.CharField(max_length=30, default='not_sent')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'[{self.category}] {self.title}'
