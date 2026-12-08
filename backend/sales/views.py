from rest_framework import filters, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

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
