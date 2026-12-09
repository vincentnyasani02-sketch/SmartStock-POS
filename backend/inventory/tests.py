from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import UserProfile
from inventory.models import Category, Product

User = get_user_model()


class InventoryTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(username='inv_admin', password='Password@123', is_staff=True)
        UserProfile.objects.update_or_create(user=self.admin, defaults={'role': UserProfile.Role.ADMIN})
        self.cashier = User.objects.create_user(username='inv_cashier', password='Password@123')
        UserProfile.objects.update_or_create(user=self.cashier, defaults={'role': UserProfile.Role.CASHIER})

        self.cat = Category.objects.create(name='Drinks', description='Beverages')
        self.prod = Product.objects.create(
            category=self.cat,
            name='Soda',
            sku='DRK-01',
            cost_price=Decimal('40.00'),
            selling_price=Decimal('60.00'),
            stock_quantity=3,
            reorder_level=5,
        )

    def test_cashier_can_list_but_cannot_create_product(self):
        self.client.force_authenticate(user=self.cashier)
        res = self.client.get('/api/inventory/products/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        create_res = self.client.post(
            '/api/inventory/products/',
            {'category': self.cat.id, 'name': 'Juice', 'sku': 'DRK-02', 'cost_price': '50.00', 'selling_price': '80.00', 'stock_quantity': 10},
        )
        self.assertEqual(create_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_crud_and_negative_validation(self):
        self.client.force_authenticate(user=self.admin)
        bad = self.client.post(
            '/api/inventory/products/',
            {'category': self.cat.id, 'name': 'Bad', 'sku': 'BAD-01', 'cost_price': '-10.00', 'selling_price': '20.00', 'stock_quantity': 5},
        )
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

        low_res = self.client.get('/api/inventory/products/?low_stock=true')
        self.assertEqual(low_res.status_code, status.HTTP_200_OK)
        self.assertEqual(low_res.data['count'], 1)

    def test_stock_adjustment_and_purchase_order_receive(self):
        self.client.force_authenticate(user=self.admin)
        adj = self.client.post(
            f'/api/inventory/products/{self.prod.id}/adjust-stock/',
            {'quantity': 5, 'movement_type': 'adjustment', 'note': 'Count correction'},
            format='json',
        )
        self.assertEqual(adj.status_code, status.HTTP_201_CREATED)
        self.assertEqual(adj.data['previous_quantity'], 3)
        self.assertEqual(adj.data['new_quantity'], 8)

        sup = self.client.post('/api/inventory/suppliers/', {'name': 'Test Supplier', 'phone': '254700112233'})
        self.assertEqual(sup.status_code, status.HTTP_201_CREATED)

        po = self.client.post(
            '/api/inventory/purchase-orders/',
            {'supplier': sup.data['id'], 'items': [{'product': self.prod.id, 'quantity': 10, 'unit_cost': '40.00'}]},
            format='json',
        )
        self.assertEqual(po.status_code, status.HTTP_201_CREATED)
        rec = self.client.post(f"/api/inventory/purchase-orders/{po.data['id']}/receive/")
        self.assertEqual(rec.status_code, status.HTTP_200_OK)
        self.assertEqual(rec.data['status'], 'received')
        self.prod.refresh_from_db()
        self.assertEqual(self.prod.stock_quantity, 18)
