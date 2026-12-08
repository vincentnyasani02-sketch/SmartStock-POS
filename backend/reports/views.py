import csv
from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, DecimalField, ExpressionWrapper, F, Sum
from django.db.models.functions import TruncDate, TruncMonth, TruncWeek
from django.http import HttpResponse
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import is_admin_user
from inventory.models import Product
from payments.models import MpesaPayment
from sales.models import Sale, SaleItem


def _scoped_sales(user, status_filter='completed'):
    qs = Sale.objects.all()
    if status_filter:
        qs = qs.filter(status=status_filter)
    if not is_admin_user(user):
        qs = qs.filter(user=user)
    return qs


class DashboardReportView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        today = timezone.localdate()
        sales = _scoped_sales(request.user, 'completed')
        today_sales = sales.filter(created_at__date=today)
        today_revenue = today_sales.aggregate(total=Sum('total'))['total'] or Decimal('0.00')
        total_revenue = sales.aggregate(total=Sum('total'))['total'] or Decimal('0.00')

        active_products = Product.objects.filter(is_active=True)
        total_products = active_products.count()
        inventory_agg = active_products.aggregate(
            cost_value=Sum(
                ExpressionWrapper(F('cost_price') * F('stock_quantity'), output_field=DecimalField(max_digits=14, decimal_places=2))
            ),
            retail_value=Sum(
                ExpressionWrapper(F('selling_price') * F('stock_quantity'), output_field=DecimalField(max_digits=14, decimal_places=2))
            ),
        )
        low_stock_qs = active_products.filter(stock_quantity__lte=F('reorder_level')).select_related('category')
        low_stock_products = [
            {
                'id': p.id,
                'name': p.name,
                'sku': p.sku,
                'category': p.category.name if p.category else '',
                'stock_quantity': p.stock_quantity,
                'reorder_level': p.reorder_level,
            }
            for p in low_stock_qs[:10]
        ]

        pending_payments_qs = MpesaPayment.objects.filter(status=MpesaPayment.Status.PENDING)
        if not is_admin_user(request.user):
            pending_payments_qs = pending_payments_qs.filter(sale__user=request.user)

        gross_profit = sum(
            (item.line_total - (item.product.cost_price * item.quantity))
            for sale in sales.prefetch_related('items__product')
            for item in sale.items.all()
        )

        return Response({
            'total_products': total_products,
            'inventory_value': inventory_agg['cost_value'] or Decimal('0.00'),
            'retail_inventory_value': inventory_agg['retail_value'] or Decimal('0.00'),
            'today_sales': today_revenue,
            'today_revenue': today_revenue,
            'today_transactions': today_sales.count(),
            'total_revenue': total_revenue,
            'total_transactions': sales.count(),
            'transaction_count': today_sales.count(),
            'gross_profit': gross_profit,
            'low_stock_count': low_stock_qs.count(),
            'low_stock_products': low_stock_products,
            'pending_payments': pending_payments_qs.count(),
        })


class SalesChartView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        sales = _scoped_sales(request.user, 'completed')
        today = timezone.localdate()

        # Daily sales (last 14 days)
        start_daily = today - timedelta(days=13)
        daily_rows = (
            sales.filter(created_at__date__gte=start_daily)
            .annotate(day=TruncDate('created_at'))
            .values('day')
            .annotate(revenue=Sum('total'), count=Count('id'))
            .order_by('day')
        )
        daily_map = {row['day']: row for row in daily_rows}
        daily_sales = []
        for i in range(14):
            d = start_daily + timedelta(days=i)
            row = daily_map.get(d, {})
            daily_sales.append({
                'date': d.isoformat(),
                'revenue': float(row.get('revenue') or 0),
                'count': int(row.get('count') or 0),
            })

        # Weekly revenue (last 8 weeks)
        start_weekly = today - timedelta(weeks=8)
        weekly_rows = (
            sales.filter(created_at__date__gte=start_weekly)
            .annotate(week=TruncWeek('created_at'))
            .values('week')
            .annotate(revenue=Sum('total'), count=Count('id'))
            .order_by('week')
        )
        weekly_revenue = [
            {
                'week': row['week'].date().isoformat() if row['week'] else '',
                'revenue': float(row['revenue'] or 0),
                'count': int(row['count'] or 0),
            }
            for row in weekly_rows
        ]

        # Monthly revenue (last 6 months)
        start_monthly = today - timedelta(days=180)
        monthly_rows = (
            sales.filter(created_at__date__gte=start_monthly)
            .annotate(month=TruncMonth('created_at'))
            .values('month')
            .annotate(revenue=Sum('total'), count=Count('id'))
            .order_by('month')
        )
        monthly_revenue = [
            {
                'month': row['month'].strftime('%Y-%m') if row['month'] else '',
                'revenue': float(row['revenue'] or 0),
                'count': int(row['count'] or 0),
            }
            for row in monthly_rows
        ]

        # Best-selling products
        item_qs = SaleItem.objects.filter(sale__in=sales)
        best_selling = [
            {
                'product_id': row['product_id'],
                'name': row['product__name'],
                'quantity': int(row['total_qty'] or 0),
                'revenue': float(row['total_rev'] or 0),
            }
            for row in item_qs.values('product_id', 'product__name')
            .annotate(total_qty=Sum('quantity'), total_rev=Sum('line_total'))
            .order_by('-total_qty')[:5]
        ]

        # Payment method distribution
        payment_methods = [
            {
                'method': row['payment_method'],
                'count': int(row['count'] or 0),
                'total': float(row['total'] or 0),
            }
            for row in sales.values('payment_method').annotate(count=Count('id'), total=Sum('total'))
        ]

        return Response({
            'daily_sales': daily_sales,
            'weekly_revenue': weekly_revenue,
            'monthly_revenue': monthly_revenue,
            'best_selling_products': best_selling,
            'payment_methods': payment_methods,
        })


class SalesReportView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        sales = _scoped_sales(request.user, 'completed').select_related('user', 'customer')
        date_from = request.query_params.get('date_from')
        date_to = request.query_params.get('date_to')
        if date_from:
            sales = sales.filter(created_at__date__gte=date_from)
        if date_to:
            sales = sales.filter(created_at__date__lte=date_to)

        agg = sales.aggregate(total_revenue=Sum('total'), total_count=Count('id'))
        by_method = list(
            sales.values('payment_method').annotate(count=Count('id'), total=Sum('total'))
        )
        rows = [
            {
                'id': s.id,
                'receipt_number': s.receipt_number,
                'cashier': s.user.username,
                'customer': s.customer.name if s.customer else 'Walk-in',
                'payment_method': s.payment_method,
                'total': s.total,
                'created_at': s.created_at,
            }
            for s in sales[:100]
        ]
        return Response({
            'total_revenue': agg['total_revenue'] or Decimal('0.00'),
            'transaction_count': agg['total_count'] or 0,
            'by_payment_method': by_method,
            'sales': rows,
        })


class InventoryReportView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        products = Product.objects.filter(is_active=True).select_related('category')
        low_stock = products.filter(stock_quantity__lte=F('reorder_level'))
        out_of_stock = products.filter(stock_quantity=0)
        agg = products.aggregate(
            cost_value=Sum(
                ExpressionWrapper(F('cost_price') * F('stock_quantity'), output_field=DecimalField(max_digits=14, decimal_places=2))
            ),
            retail_value=Sum(
                ExpressionWrapper(F('selling_price') * F('stock_quantity'), output_field=DecimalField(max_digits=14, decimal_places=2))
            ),
        )
        return Response({
            'product_count': products.count(),
            'low_stock_count': low_stock.count(),
            'out_of_stock_count': out_of_stock.count(),
            'cost_value': agg['cost_value'] or Decimal('0.00'),
            'retail_value': agg['retail_value'] or Decimal('0.00'),
            'low_stock_items': [
                {
                    'id': p.id,
                    'name': p.name,
                    'sku': p.sku,
                    'category': p.category.name if p.category else '',
                    'stock_quantity': p.stock_quantity,
                    'reorder_level': p.reorder_level,
                    'selling_price': p.selling_price,
                }
                for p in low_stock
            ],
        })


class SummaryReportView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        sales = _scoped_sales(request.user, 'completed')
        return Response({
            'total_sales': sales.aggregate(total=Sum('total'))['total'] or 0,
            'transaction_count': sales.count(),
            'product_count': Product.objects.filter(is_active=True).count(),
            'low_stock_count': Product.objects.filter(is_active=True, stock_quantity__lte=F('reorder_level')).count(),
        })


class ExportSalesCsvView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        sales = _scoped_sales(request.user, 'completed').select_related('user', 'customer')
        date_from = request.query_params.get('date_from')
        date_to = request.query_params.get('date_to')
        if date_from:
            sales = sales.filter(created_at__date__gte=date_from)
        if date_to:
            sales = sales.filter(created_at__date__lte=date_to)

        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="smartstock_sales_report.csv"'
        writer = csv.writer(response)
        writer.writerow(['Receipt Number', 'Date', 'Cashier', 'Customer', 'Payment Method', 'Status', 'Total (KES)'])
        for sale in sales:
            writer.writerow([
                sale.receipt_number,
                timezone.localtime(sale.created_at).strftime('%Y-%m-%d %H:%M:%S'),
                sale.user.username,
                sale.customer.name if sale.customer else 'Walk-in',
                sale.payment_method,
                sale.status,
                f'{sale.total:.2f}',
            ])
        return response
