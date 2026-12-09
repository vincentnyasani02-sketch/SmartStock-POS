from django.conf import settings
from django.core.mail import send_mail
from django.shortcuts import get_object_or_404, render
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import StoreSettings
from accounts.permissions import is_admin_user, record_audit
from .models import Customer, Sale
from .serializers import CustomerSerializer, SaleSerializer


class CustomerViewSet(viewsets.ModelViewSet):
    queryset = Customer.objects.all()
    serializer_class = CustomerSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter]
    search_fields = ['name', 'phone', 'email']

    @action(detail=True, methods=['get'], url_path='sales')
    def purchase_history(self, request, pk=None):
        customer = self.get_object()
        qs = Sale.objects.filter(customer=customer).prefetch_related('items__product', 'mpesa_payments')
        if not is_admin_user(request.user):
            qs = qs.filter(user=request.user)
        serializer = SaleSerializer(qs, many=True)
        return Response(serializer.data)


class SaleViewSet(viewsets.ModelViewSet):
    queryset = Sale.objects.select_related('user', 'customer').prefetch_related(
        'items__product', 'mpesa_payments'
    ).all()
    serializer_class = SaleSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ['get', 'post', 'head', 'options']
    filter_backends = [filters.SearchFilter]
    search_fields = ['receipt_number', 'customer__name', 'customer__phone']

    def get_queryset(self):
        qs = super().get_queryset()
        if not is_admin_user(self.request.user):
            qs = qs.filter(user=self.request.user)

        params = self.request.query_params
        if params.get('status'):
            qs = qs.filter(status=params['status'])
        if params.get('payment_method'):
            qs = qs.filter(payment_method=params['payment_method'])
        if params.get('cashier') and is_admin_user(self.request.user):
            qs = qs.filter(user_id=params['cashier'])
        if params.get('date_from'):
            qs = qs.filter(created_at__date__gte=params['date_from'])
        if params.get('date_to'):
            qs = qs.filter(created_at__date__lte=params['date_to'])
        return qs

    def perform_create(self, serializer):
        sale = serializer.save()
        record_audit(
            self.request.user,
            'SALE_CREATE',
            f'sale:{sale.id}',
            {'receipt_number': sale.receipt_number, 'payment_method': sale.payment_method, 'status': sale.status},
            self.request,
        )

    @action(detail=True, methods=['get'], url_path='receipt-html')
    def receipt_html(self, request, pk=None):
        sale = self.get_object()
        mpesa_payment = sale.mpesa_payments.filter(status__in=['success', 'completed']).first()
        return render(
            request,
            'receipts/receipt.html',
            {
                'sale': sale,
                'store': StoreSettings.get_solo(),
                'mpesa_receipt': mpesa_payment.mpesa_receipt_number if mpesa_payment else '',
            },
        )

    @action(detail=True, methods=['post'], url_path='email-receipt')
    def email_receipt(self, request, pk=None):
        sale = self.get_object()
        recipient = str(request.data.get('email') or (sale.customer.email if sale.customer else '')).strip()
        if not recipient:
            return Response({'detail': 'Customer email address is required.'}, status=status.HTTP_400_BAD_REQUEST)

        store = StoreSettings.get_solo()
        lines = [
            f'{store.business_name} - Digital Receipt',
            f'Receipt No: {sale.receipt_number}',
            f'Date: {sale.created_at.strftime("%Y-%m-%d %H:%M")}',
            f'Payment Method: {sale.payment_method.upper()}',
            '',
            'Items:',
        ]
        for item in sale.items.select_related('product').all():
            lines.append(f'- {item.product.name} x{item.quantity} @ {item.unit_price:.2f} = {item.line_total:.2f}')
        lines.append('')
        lines.append(f'Total Paid: {store.currency} {sale.total:.2f}')
        lines.append(store.receipt_footer)

        send_mail(
            subject=f'{store.business_name} Receipt {sale.receipt_number}',
            message='\n'.join(lines),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient],
            fail_silently=False,
        )
        return Response({'detail': f'Receipt sent to {recipient}.'})


class VerifyReceiptView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, receipt_number):
        sale = get_object_or_404(
            Sale.objects.select_related('user', 'customer').prefetch_related('mpesa_payments'),
            receipt_number=receipt_number,
        )
        mpesa_payment = sale.mpesa_payments.filter(status__in=['success', 'completed']).first()
        return Response({
            'valid': sale.status == Sale.Status.COMPLETED,
            'receipt_number': sale.receipt_number,
            'status': sale.status,
            'payment_method': sale.payment_method,
            'mpesa_receipt': mpesa_payment.mpesa_receipt_number if mpesa_payment else '',
            'total': sale.total,
            'cashier': sale.user.username,
            'created_at': sale.created_at,
        })
