from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from inventory.models import Product
from .models import Customer, Sale, SaleItem
from .services import finalize_sale_and_deduct_stock


class CustomerSerializer(serializers.ModelSerializer):
    purchase_count = serializers.IntegerField(source='sales.count', read_only=True)

    class Meta:
        model = Customer
        fields = ['id', 'name', 'phone', 'email', 'loyalty_points', 'purchase_count', 'created_at']
        read_only_fields = ['loyalty_points', 'created_at']


class SaleItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    sku = serializers.CharField(source='product.sku', read_only=True)

    class Meta:
        model = SaleItem
        fields = ['id', 'product', 'product_name', 'sku', 'quantity', 'unit_price', 'line_total']
        read_only_fields = ['unit_price', 'line_total']


class SaleSerializer(serializers.ModelSerializer):
    items = SaleItemSerializer(many=True)
    cashier_name = serializers.CharField(source='user.username', read_only=True)
    customer_name = serializers.CharField(source='customer.name', read_only=True, default='')
    mpesa_receipt = serializers.SerializerMethodField()
    client_reference = serializers.CharField(
        max_length=64,
        required=False,
        allow_blank=True,
        allow_null=True,
    )

    class Meta:
        model = Sale
        fields = [
            'id',
            'receipt_number',
            'client_reference',
            'user',
            'cashier_name',
            'customer',
            'customer_name',
            'payment_method',
            'status',
            'subtotal',
            'discount',
            'total',
            'stock_deducted',
            'mpesa_receipt',
            'created_at',
            'items',
        ]
        read_only_fields = [
            'receipt_number',
            'user',
            'status',
            'subtotal',
            'total',
            'stock_deducted',
            'created_at',
        ]
        extra_kwargs = {
            'client_reference': {
                'required': False,
                'allow_blank': True,
                'allow_null': True,
                'validators': [],
            },
        }

    def get_mpesa_receipt(self, obj):
        payment = obj.mpesa_payments.filter(status__in=['success', 'completed']).first()
        return payment.mpesa_receipt_number if payment else ''

    @transaction.atomic
    def create(self, validated_data):
        client_ref = validated_data.get('client_reference')
        if client_ref:
            existing = Sale.objects.filter(client_reference=client_ref).first()
            if existing:
                return existing

        item_data = validated_data.pop('items', [])
        if not item_data:
            raise serializers.ValidationError({'items': 'At least one item is required.'})

        payment_method = validated_data.get('payment_method', Sale.PaymentMethod.CASH)
        initial_status = (
            Sale.Status.PENDING
            if payment_method == Sale.PaymentMethod.MPESA
            else Sale.Status.COMPLETED
        )
        validated_data['status'] = initial_status

        sale = Sale.objects.create(user=self.context['request'].user, **validated_data)
        subtotal = Decimal('0.00')

        product_ids = [d['product'].id for d in item_data]
        locked_products = {
            p.id: p for p in Product.objects.select_for_update().filter(id__in=product_ids)
        }

        for data in item_data:
            product = locked_products[data['product'].id]
            quantity = data['quantity']
            if quantity < 1:
                raise serializers.ValidationError({'items': 'Quantity must be at least 1.'})
            if product.stock_quantity < quantity:
                raise serializers.ValidationError(
                    {'items': f'Insufficient stock for {product.name}. Available: {product.stock_quantity}'}
                )

            unit_price = product.selling_price
            line_total = unit_price * quantity
            subtotal += line_total
            SaleItem.objects.create(
                sale=sale,
                product=product,
                quantity=quantity,
                unit_price=unit_price,
                line_total=line_total,
            )

        discount = sale.discount or Decimal('0.00')
        if discount < 0 or discount > subtotal:
            raise serializers.ValidationError({'discount': 'Discount must be between 0 and subtotal.'})

        sale.subtotal = subtotal
        sale.total = subtotal - discount
        sale.save(update_fields=['subtotal', 'total'])

        # Only cash sales are immediately completed and deduct stock.
        # M-Pesa sales remain PENDING until Daraja payment confirmation.
        if payment_method == Sale.PaymentMethod.CASH:
            sale = finalize_sale_and_deduct_stock(sale.id)

        return sale
