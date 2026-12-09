from rest_framework import serializers

from .models import MpesaPayment


class MpesaPaymentSerializer(serializers.ModelSerializer):
    sale_receipt = serializers.CharField(source='sale.receipt_number', read_only=True)
    sale_status = serializers.CharField(source='sale.status', read_only=True)
    sale_total = serializers.DecimalField(source='sale.total', max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = MpesaPayment
        fields = [
            'id',
            'sale',
            'sale_receipt',
            'sale_status',
            'sale_total',
            'transaction_reference',
            'phone_number',
            'amount',
            'checkout_request_id',
            'merchant_request_id',
            'mpesa_receipt_number',
            'transaction_date',
            'status',
            'result_code',
            'result_description',
            'reconciled',
            'reconciled_at',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'transaction_reference',
            'checkout_request_id',
            'merchant_request_id',
            'mpesa_receipt_number',
            'transaction_date',
            'status',
            'result_code',
            'result_description',
            'created_at',
            'updated_at',
        ]
