import os
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from accounts.models import StoreSettings, UserProfile
from inventory.models import Category, Product, Supplier
from payments.models import MpesaPayment
from sales.models import Customer, Sale, SaleItem
from sales.services import finalize_sale_and_deduct_stock


class Command(BaseCommand):
    help = 'Seed SmartStock POS with sample users, categories, products, customers, and sales.'

    def handle(self, *args, **options):
        User = get_user_model()
        StoreSettings.get_solo()

        admin_user, _ = User.objects.get_or_create(
            username='admin',
            defaults={'email': 'admin@smartstockpos.co.ke', 'first_name': 'System', 'last_name': 'Admin', 'is_staff': True, 'is_superuser': True},
        )
        admin_user.email = os.getenv('OTP_EMAIL_ADDRESS', '') or os.getenv('EMAIL_HOST_USER', '') or 'admin@smartstockpos.co.ke'
        admin_user.is_staff = True
        admin_user.is_superuser = True
        admin_user.is_active = True
        admin_user.set_password('Admin@1234')
        admin_user.save()
        UserProfile.objects.update_or_create(user=admin_user, defaults={'role': UserProfile.Role.ADMIN, 'phone': '254700000001'})

        cashier_user, _ = User.objects.get_or_create(
            username='cashier1',
            defaults={'email': 'cashier1@smartstockpos.co.ke', 'first_name': 'Jane', 'last_name': 'Wanjiku'},
        )
        cashier_user.is_active = True
        cashier_user.set_password('Cashier@1234')
        cashier_user.save()
        UserProfile.objects.update_or_create(user=cashier_user, defaults={'role': UserProfile.Role.CASHIER, 'phone': '254711000002'})

        supplier, _ = Supplier.objects.get_or_create(
            name='Nairobi Wholesale Distributors',
            defaults={'phone': '254722111222', 'email': 'orders@nairobidist.co.ke', 'address': 'Industrial Area, Nairobi'},
        )

        categories_data = [
            ('Beverages', 'Soft drinks, water, juices, and tea'),
            ('Groceries', 'Everyday household food staples'),
            ('Electronics', 'Chargers, cables, and accessories'),
            ('Personal Care', 'Soaps, lotions, and hygiene products'),
            ('Stationery', 'Notebooks, pens, and office supplies'),
        ]
        categories = {}
        for name, desc in categories_data:
            cat, _ = Category.objects.get_or_create(name=name, defaults={'description': desc})
            categories[name] = cat

        products_data = [
            ('Beverages', 'Brookside Fresh Milk 500ml', 'BEV-001', '616110001001', Decimal('52.00'), Decimal('65.00'), 48, 10),
            ('Beverages', 'Keringet Still Water 500ml', 'BEV-002', '616110001002', Decimal('25.00'), Decimal('40.00'), 60, 15),
            ('Beverages', 'Coca-Cola 500ml PET', 'BEV-003', '616110001003', Decimal('45.00'), Decimal('60.00'), 4, 12),
            ('Groceries', 'Jogoo Maize Meal 2kg', 'GRO-001', '616110002001', Decimal('145.00'), Decimal('180.00'), 35, 8),
            ('Groceries', 'Kabras Sugar 2kg', 'GRO-002', '616110002002', Decimal('250.00'), Decimal('300.00'), 28, 8),
            ('Groceries', 'Elianto Cooking Oil 1L', 'GRO-003', '616110002003', Decimal('280.00'), Decimal('340.00'), 3, 6),
            ('Electronics', 'Oraimo USB-C Fast Cable', 'ELC-001', '616110003001', Decimal('250.00'), Decimal('450.00'), 20, 5),
            ('Electronics', '20W Type-C Power Adapter', 'ELC-002', '616110003002', Decimal('650.00'), Decimal('1100.00'), 12, 4),
            ('Personal Care', 'Geisha Herbal Soap 125g', 'PER-001', '616110004001', Decimal('55.00'), Decimal('80.00'), 40, 10),
            ('Stationery', 'Kasuku A4 Exercise Book 200pg', 'STN-001', '616110005001', Decimal('75.00'), Decimal('110.00'), 50, 10),
        ]
        products = {}
        for cat_name, name, sku, barcode, cost, price, qty, reorder in products_data:
            prod, _ = Product.objects.get_or_create(
                sku=sku,
                defaults={
                    'category': categories[cat_name],
                    'supplier': supplier,
                    'name': name,
                    'barcode': barcode,
                    'description': f'{name} - Retail pack',
                    'cost_price': cost,
                    'selling_price': price,
                    'stock_quantity': qty,
                    'reorder_level': reorder,
                },
            )
            products[sku] = prod

        c1, _ = Customer.objects.get_or_create(phone='254722334455', defaults={'name': 'Amina Hassan', 'email': 'amina@example.com'})
        c2, _ = Customer.objects.get_or_create(phone='254733445566', defaults={'name': 'Brian Ochieng', 'email': 'brian@example.com'})

        if Sale.objects.count() == 0:
            sale1 = Sale.objects.create(
                user=cashier_user,
                customer=c1,
                payment_method=Sale.PaymentMethod.CASH,
                status=Sale.Status.PENDING,
                subtotal=Decimal('310.00'),
                total=Decimal('310.00'),
            )
            SaleItem.objects.create(sale=sale1, product=products['BEV-001'], quantity=2, unit_price=Decimal('65.00'), line_total=Decimal('130.00'))
            SaleItem.objects.create(sale=sale1, product=products['GRO-001'], quantity=1, unit_price=Decimal('180.00'), line_total=Decimal('180.00'))
            finalize_sale_and_deduct_stock(sale1.id)

            sale2 = Sale.objects.create(
                user=admin_user,
                customer=c2,
                payment_method=Sale.PaymentMethod.MPESA,
                status=Sale.Status.PENDING,
                subtotal=Decimal('450.00'),
                total=Decimal('450.00'),
            )
            SaleItem.objects.create(sale=sale2, product=products['ELC-001'], quantity=1, unit_price=Decimal('450.00'), line_total=Decimal('450.00'))
            finalize_sale_and_deduct_stock(sale2.id)
            MpesaPayment.objects.create(
                sale=sale2,
                phone_number='254733445566',
                amount=Decimal('450.00'),
                checkout_request_id='ws_CO_SEED_001',
                merchant_request_id='MR_SEED_001',
                mpesa_receipt_number='UBC8XYZ123',
                status=MpesaPayment.Status.SUCCESS,
                result_code='0',
                result_description='The service request is processed successfully.',
            )

        self.stdout.write(self.style.SUCCESS('SmartStock POS seed data ready. Admin: admin / Admin@1234 | Cashier: cashier1 / Cashier@1234'))
