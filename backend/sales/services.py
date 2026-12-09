from django.db import transaction
from rest_framework import serializers

from accounts.models import Notification
from accounts.notifications import create_notification
from inventory.models import Product, StockMovement
from .models import Sale


@transaction.atomic
def finalize_sale_and_deduct_stock(sale_id):
    """
    Atomically mark a sale as completed and deduct inventory once.
    Idempotent: if stock_deducted is already True, it does nothing.
    """
    sale = Sale.objects.select_for_update().get(pk=sale_id)
    if sale.stock_deducted:
        if sale.status != Sale.Status.COMPLETED:
            sale.status = Sale.Status.COMPLETED
            sale.save(update_fields=['status'])
        return sale

    items = list(sale.items.select_related('product').all())
    product_ids = [item.product_id for item in items]
    locked_products = {
        p.id: p for p in Product.objects.select_for_update().filter(id__in=product_ids)
    }

    for item in items:
        product = locked_products[item.product_id]
        if product.stock_quantity < item.quantity:
            raise serializers.ValidationError(
                {'items': f'Insufficient stock for {product.name}. Available: {product.stock_quantity}'}
            )
        prev_qty = product.stock_quantity
        new_qty = prev_qty - item.quantity
        product.stock_quantity = new_qty
        product.save(update_fields=['stock_quantity', 'updated_at'])
        StockMovement.objects.create(
            product=product,
            user=sale.user,
            movement_type=StockMovement.MovementType.SALE,
            quantity=-item.quantity,
            previous_quantity=prev_qty,
            new_quantity=new_qty,
            reference=sale.receipt_number,
            note=f'Sale {sale.receipt_number} ({sale.payment_method})',
        )
        if new_qty <= product.reorder_level:
            create_notification(
                category=Notification.Category.LOW_STOCK,
                title=f'Low Stock: {product.name}',
                message=f'{product.name} ({product.sku}) has {new_qty} units left (min: {product.reorder_level}).',
            )

    sale.stock_deducted = True
    sale.status = Sale.Status.COMPLETED
    sale.save(update_fields=['stock_deducted', 'status'])

    if sale.customer:
        sale.customer.loyalty_points += 1
        sale.customer.save(update_fields=['loyalty_points'])

    return sale
