from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from inventory.models import Category, Product
from payments.daraja import normalize_kenyan_phone
from payments.models import MpesaPayment
from sales.models import Sale, SaleItem

User = get_user_model()


@override_settings(
    MPESA_CONSUMER_KEY='test_key',
    MPESA_CONSUMER_SECRET='test_secret',
    MPESA_PASSKEY='test_passkey',
    MPESA_SHORTCODE='174379',
    MPESA_CALLBACK_URL='https://example.com/api/payments/callback/',
)
class MpesaPaymentTests(APITestCase):
    def setUp(self):
        self.cashier = User.objects.create_user(username='mpesa_cashier', password='Password@123')
        self.cat = Category.objects.create(name='General')
        self.product = Product.objects.create(
            category=self.cat,
            name='Sugar 2kg',
            sku='SUG-2KG',
            cost_price=Decimal('200.00'),
            selling_price=Decimal('300.00'),
            stock_quantity=10,
            reorder_level=2,
        )
        self.sale = Sale.objects.create(
            user=self.cashier,
            payment_method=Sale.PaymentMethod.MPESA,
            status=Sale.Status.PENDING,
            subtotal=Decimal('600.00'),
            total=Decimal('600.00'),
        )
        SaleItem.objects.create(
            sale=self.sale,
            product=self.product,
            quantity=2,
            unit_price=Decimal('300.00'),
            line_total=Decimal('600.00'),
        )
        self.client.force_authenticate(user=self.cashier)

    def test_phone_normalization(self):
        self.assertEqual(normalize_kenyan_phone('0712345678'), '254712345678')
        self.assertEqual(normalize_kenyan_phone('+254712345678'), '254712345678')

    @patch('payments.views.DarajaClient.stk_push')
    def test_stk_push_and_successful_callback_and_duplicate_protection(self, mock_stk):
        mock_stk.return_value = {
            'CheckoutRequestID': 'ws_CO_TEST_12345',
            'MerchantRequestID': 'MR_TEST_12345',
            'ResponseCode': '0',
            'ResponseDescription': 'Success. Request accepted for processing',
        }
        push_res = self.client.post(
            '/api/payments/stk-push/',
            {'sale': self.sale.id, 'phone_number': '0712345678'},
            format='json',
        )
        self.assertEqual(push_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(push_res.data['status'], MpesaPayment.Status.PENDING)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_quantity, 10)  # Still not deducted!

        callback_payload = {
            'Body': {
                'stkCallback': {
                    'MerchantRequestID': 'MR_TEST_12345',
                    'CheckoutRequestID': 'ws_CO_TEST_12345',
                    'ResultCode': 0,
                    'ResultDesc': 'The service request is processed successfully.',
                    'CallbackMetadata': {
                        'Item': [
                            {'Name': 'Amount', 'Value': 600},
                            {'Name': 'MpesaReceiptNumber', 'Value': 'QWE123RTY4'},
                            {'Name': 'TransactionDate', 'Value': 20261208203000},
                        ]
                    },
                }
            }
        }
        self.client.force_authenticate(user=None)
        cb_res = self.client.post('/api/payments/callback/', callback_payload, format='json')
        self.assertEqual(cb_res.status_code, status.HTTP_200_OK)

        self.product.refresh_from_db()
        self.sale.refresh_from_db()
        payment = MpesaPayment.objects.get(checkout_request_id='ws_CO_TEST_12345')
        self.assertEqual(payment.status, MpesaPayment.Status.SUCCESS)
        self.assertEqual(payment.mpesa_receipt_number, 'QWE123RTY4')
        self.assertEqual(self.sale.status, Sale.Status.COMPLETED)
        self.assertEqual(self.product.stock_quantity, 8)

        # Duplicate callback must NOT deduct stock again
        dup_res = self.client.post('/api/payments/callback/', callback_payload, format='json')
        self.assertEqual(dup_res.status_code, status.HTTP_200_OK)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_quantity, 8)

    def test_cancelled_callback_does_not_deduct_stock(self):
        payment = MpesaPayment.objects.create(
            sale=self.sale,
            phone_number='254712345678',
            amount=Decimal('600.00'),
            checkout_request_id='ws_CO_CANCEL_1',
        )
        self.client.force_authenticate(user=None)
        res = self.client.post(
            '/api/payments/callback/',
            {
                'Body': {
                    'stkCallback': {
                        'CheckoutRequestID': 'ws_CO_CANCEL_1',
                        'ResultCode': 1032,
                        'ResultDesc': 'Request cancelled by user',
                    }
                }
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        payment.refresh_from_db()
        self.sale.refresh_from_db()
        self.product.refresh_from_db()
        self.assertEqual(payment.status, MpesaPayment.Status.CANCELLED)
        self.assertEqual(self.sale.status, Sale.Status.PENDING)
        self.assertEqual(self.product.stock_quantity, 10)

    def test_invalid_callback_returns_400(self):
        self.client.force_authenticate(user=None)
        res = self.client.post('/api/payments/callback/', {'invalid': True}, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
