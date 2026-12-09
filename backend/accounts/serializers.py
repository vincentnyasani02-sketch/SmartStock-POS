from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import AuditLog, Notification, StoreSettings, UserProfile
from .permissions import get_user_role

User = get_user_model()


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs['new_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        validate_password(attrs['new_password'], self.context['request'].user)
        if not self.context['request'].user.check_password(attrs['old_password']):
            raise serializers.ValidationError({'old_password': 'Current password is incorrect.'})
        return attrs


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    phone = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'password', 'phone']

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        phone = validated_data.pop('phone', '')
        user = User.objects.create_user(**validated_data)
        profile, _ = UserProfile.objects.get_or_create(user=user)
        profile.role = UserProfile.Role.CASHIER
        profile.phone = phone
        profile.save(update_fields=['role', 'phone'])
        return user


class UserSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()
    phone = serializers.SerializerMethodField()
    two_factor_enabled = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'first_name',
            'last_name',
            'is_staff',
            'is_active',
            'role',
            'phone',
            'two_factor_enabled',
            'date_joined',
        ]

    def get_role(self, obj):
        return get_user_role(obj)

    def get_phone(self, obj):
        profile = getattr(obj, 'profile', None)
        return profile.phone if profile else ''

    def get_two_factor_enabled(self, obj):
        profile = getattr(obj, 'profile', None)
        return profile.two_factor_enabled if profile else False


class UserManageSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    role = serializers.ChoiceField(choices=UserProfile.Role.choices, default=UserProfile.Role.CASHIER)
    phone = serializers.CharField(required=False, allow_blank=True, default='')
    two_factor_enabled = serializers.BooleanField(required=False, default=True)

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'first_name',
            'last_name',
            'password',
            'is_active',
            'role',
            'phone',
            'two_factor_enabled',
            'date_joined',
        ]
        read_only_fields = ['date_joined']

    def validate_password(self, value):
        if value:
            validate_password(value)
        return value

    def create(self, validated_data):
        role = validated_data.pop('role', UserProfile.Role.CASHIER)
        phone = validated_data.pop('phone', '')
        two_factor_enabled = validated_data.pop('two_factor_enabled', True)
        password = validated_data.pop('password', None)
        if not password:
            raise serializers.ValidationError({'password': 'Password is required when creating a user.'})
        user = User.objects.create_user(
            password=password,
            is_staff=(role == UserProfile.Role.ADMIN),
            **validated_data,
        )
        profile, _ = UserProfile.objects.get_or_create(user=user)
        profile.role = role
        profile.phone = phone
        profile.two_factor_enabled = two_factor_enabled
        profile.save(update_fields=['role', 'phone', 'two_factor_enabled'])
        return user

    def update(self, instance, validated_data):
        role = validated_data.pop('role', None)
        phone = validated_data.pop('phone', None)
        two_factor_enabled = validated_data.pop('two_factor_enabled', None)
        password = validated_data.pop('password', None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        if role is not None:
            instance.is_staff = (role == UserProfile.Role.ADMIN)
        if password:
            instance.set_password(password)
        instance.save()

        profile, _ = UserProfile.objects.get_or_create(user=instance)
        if role is not None:
            profile.role = role
        if phone is not None:
            profile.phone = phone
        if two_factor_enabled is not None:
            profile.two_factor_enabled = two_factor_enabled
        profile.save()
        return instance

    def to_representation(self, instance):
        return UserSerializer(instance).data


class StoreSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = StoreSettings
        fields = [
            'id',
            'business_name',
            'tagline',
            'phone',
            'email',
            'address',
            'kra_pin',
            'currency',
            'low_stock_threshold',
            'receipt_footer',
            'updated_at',
        ]
        read_only_fields = ['id', 'updated_at']


class AuditLogSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True, default='system')

    class Meta:
        model = AuditLog
        fields = ['id', 'username', 'action', 'resource', 'details', 'ip_address', 'created_at']


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'category', 'title', 'message', 'is_read', 'whatsapp_status', 'created_at']
        read_only_fields = ['category', 'title', 'message', 'whatsapp_status', 'created_at']
