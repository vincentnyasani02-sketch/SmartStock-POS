from unittest.mock import patch
import re

from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.urls import reverse
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import EmailOtpChallenge, UserProfile

User = get_user_model()


class AccountsAuthTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(username='admin_u', password='Password@123', is_staff=True)
        UserProfile.objects.update_or_create(user=self.admin, defaults={'role': UserProfile.Role.ADMIN, 'two_factor_enabled': False})

        self.cashier = User.objects.create_user(username='cashier_u', password='Password@123')
        UserProfile.objects.update_or_create(user=self.cashier, defaults={'role': UserProfile.Role.CASHIER, 'two_factor_enabled': False})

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

    @patch('accounts.views.send_mail')
    def test_email_two_factor_login(self, mock_send_mail):
        self.admin.email = 'admin@example.com'
        self.admin.save(update_fields=['email'])
        self.admin.profile.two_factor_enabled = True
        self.admin.profile.save(update_fields=['two_factor_enabled'])

        login_res = self.client.post(reverse('login'), {'username': 'admin_u', 'password': 'Password@123'})
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        self.assertTrue(login_res.data['requires_2fa'])
        mock_send_mail.assert_called_once()

        message = mock_send_mail.call_args.kwargs['message']
        code_match = re.search(r'code is (\d{6})', message)
        self.assertIsNotNone(code_match)

        verify_res = self.client.post(reverse('verify_otp'), {
            'challenge_id': login_res.data['challenge_id'],
            'code': code_match.group(1),
        })
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        self.assertIn('access', verify_res.data)
        challenge = EmailOtpChallenge.objects.get(id=login_res.data['challenge_id'])
        self.assertTrue(challenge.consumed)

    @patch('accounts.views.send_mail')
    def test_password_reset_flow(self, mock_send_mail):
        self.admin.email = 'admin@example.com'
        self.admin.save(update_fields=['email'])

        res = self.client.post('/api/accounts/password-reset/', {'email': 'admin@example.com'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('If the email exists', res.data['detail'])

        uid = urlsafe_base64_encode(force_bytes(self.admin.pk))
        token = default_token_generator.make_token(self.admin)

        res = self.client.post('/api/accounts/password-reset-confirm/', {
            'uid': uid,
            'token': token,
            'new_password': 'NewPassword@123',
            'confirm_password': 'NewPassword@123',
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        self.admin.refresh_from_db()
        self.assertTrue(self.admin.check_password('NewPassword@123'))
