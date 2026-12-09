from django.contrib import admin

from .models import Customer, Sale, SaleItem


class SaleItemInline(admin.TabularInline):
    model = SaleItem
    extra = 0
    readonly_fields = ['product', 'quantity', 'unit_price', 'line_total']


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ['name', 'phone', 'email', 'loyalty_points', 'created_at']
    search_fields = ['name', 'phone', 'email']


@admin.register(Sale)
class SaleAdmin(admin.ModelAdmin):
    list_display = ['receipt_number', 'user', 'customer', 'payment_method', 'status', 'total', 'stock_deducted', 'created_at']
    list_filter = ['status', 'payment_method', 'stock_deducted']
    search_fields = ['receipt_number', 'user__username', 'customer__name']
    inlines = [SaleItemInline]
