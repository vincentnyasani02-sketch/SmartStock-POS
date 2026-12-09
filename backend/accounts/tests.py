from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import UserProfile

User = get_user_model()


class AccountsAuthTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(username='admin_u', password='Password@123', is_staff=True)
        UserProfile.objects.update_or_create(user=self.admin, defaults={'role': UserProfile.Role.ADMIN})

        self.cashier = User.objects.create_user(username='cashier_u', password='Password@123')
        UserProfile.objects.update_or_create(user=self.cashier, defaults={'role': UserProfile.Role.CASHIER})

    def test_login_and_profile_returns_role(self):
        res = self.client.post(reverse('login'), {'username': 'cashier_u', 'password': 'Password@123'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('access', res.data)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        profile = self.client.get(reverse('profile'))
        self.assertEqual(profile.status_code, status.HTTP_200_OK)
        self.assertEqual(profile.data['role'], 'CASHIER')

    def test_cashier_cannot_manage_users_or_update_settings(self):
        self.client.force_authenticate(user=self.cashier)
        res = self.client.get('/api/accounts/users/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        res_settings = self.client.put(reverse('store_settings'), {'business_name': 'Hacked'})
        self.assertEqual(res_settings.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_create_user_and_update_settings(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.post(
            '/api/accounts/users/',
            {'username': 'cashier2', 'password': 'Password@123', 'role': 'CASHIER', 'email': 'c2@test.com'},
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['role'], 'CASHIER')

        res_settings = self.client.put(reverse('store_settings'), {'business_name': 'SmartStock Nairobi'})
        self.assertEqual(res_settings.status_code, status.HTTP_200_OK)
        self.assertEqual(res_settings.data['business_name'], 'SmartStock Nairobi')

    def test_logout_blacklists_refresh_token(self):
        login_res = self.client.post(reverse('login'), {'username': 'admin_u', 'password': 'Password@123'})
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_res.data['access']}")
        logout_res = self.client.post(reverse('logout'), {'refresh': login_res.data['refresh']})
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)

        refresh_res = self.client.post(reverse('token_refresh'), {'refresh': login_res.data['refresh']})
        self.assertEqual(refresh_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_authenticated_user_can_change_password(self):
        self.client.force_authenticate(user=self.cashier)
        res = self.client.post('/api/accounts/change-password/', {
            'old_password': 'Password@123',
            'new_password': 'NewPassword@123',
            'confirm_password': 'NewPassword@123',
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.cashier.refresh_from_db()
        self.assertTrue(self.cashier.check_password('NewPassword@123'))

    def test_password_reset_request_never_reveals_account_existence(self):
        res = self.client.post('/api/accounts/password-reset/', {'email': 'does-not-exist@example.com'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('If the email exists', res.data['detail'])
