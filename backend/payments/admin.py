from django.contrib import admin

from .models import MpesaPayment


@admin.register(MpesaPayment)
class MpesaPaymentAdmin(admin.ModelAdmin):
    list_display = ['transaction_reference', 'sale', 'phone_number', 'amount', 'mpesa_receipt_number', 'status', 'created_at']
    list_filter = ['status']
    search_fields = ['transaction_reference', 'mpesa_receipt_number', 'phone_number', 'checkout_request_id']
    readonly_fields = ['callback_payload', 'created_at', 'updated_at']
