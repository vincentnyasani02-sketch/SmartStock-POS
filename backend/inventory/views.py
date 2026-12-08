from django.db.models import F
from django.db.models.deletion import ProtectedError
from rest_framework import filters, status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.permissions import IsAdminOrReadOnly, record_audit
from .models import Category, Product, StockMovement, Supplier
from .serializers import (
    CategorySerializer,
    ProductSerializer,
    StockMovementSerializer,
    SupplierSerializer,
)


class SupplierViewSet(viewsets.ModelViewSet):
    queryset = Supplier.objects.all()
    serializer_class = SupplierSerializer
    permission_classes = [IsAdminOrReadOnly]


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [filters.SearchFilter]
    search_fields = ['name', 'description']

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        try:
            self.perform_destroy(instance)
        except ProtectedError:
            return Response(
                {'detail': 'Cannot delete category that still has products assigned.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.select_related('category', 'supplier').filter(is_active=True)
    serializer_class = ProductSerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'sku', 'barcode', 'description']
    ordering_fields = ['name', 'stock_quantity', 'selling_price', 'created_at']

    def get_queryset(self):
        qs = super().get_queryset()
        category_id = self.request.query_params.get('category')
        if category_id:
            qs = qs.filter(category_id=category_id)
        low_stock = self.request.query_params.get('low_stock')
        if low_stock and low_stock.lower() == 'true':
            qs = qs.filter(stock_quantity__lte=F('reorder_level'))
        return qs

    def perform_create(self, serializer):
        product = serializer.save()
        if product.stock_quantity > 0:
            StockMovement.objects.create(
                product=product,
                movement_type=StockMovement.MovementType.PURCHASE,
                quantity=product.stock_quantity,
                reference='INITIAL',
                note='Initial stock on product creation',
            )
        record_audit(self.request.user, 'PRODUCT_CREATE', f'product:{product.id}', {'sku': product.sku}, self.request)

    def perform_destroy(self, instance):
        sku = instance.sku
        pid = instance.id
        try:
            instance.delete()
            record_audit(self.request.user, 'PRODUCT_DELETE', f'product:{pid}', {'sku': sku}, self.request)
        except ProtectedError:
            instance.is_active = False
            instance.save(update_fields=['is_active', 'updated_at'])
            record_audit(self.request.user, 'PRODUCT_ARCHIVE', f'product:{pid}', {'sku': sku}, self.request)


class StockMovementViewSet(viewsets.ModelViewSet):
    queryset = StockMovement.objects.select_related('product').all()
    serializer_class = StockMovementSerializer
    permission_classes = [IsAuthenticated]
