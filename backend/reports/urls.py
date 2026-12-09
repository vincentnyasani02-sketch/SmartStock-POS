from django.urls import path

from .views import (
    BusinessIntelligenceView,
    CashierPerformanceView,
    DashboardReportView,
    ExportSalesCsvView,
    InventoryReportView,
    PrintableReportView,
    SalesChartView,
    SalesReportView,
    SummaryReportView,
)

urlpatterns = [
    path('dashboard/', DashboardReportView.as_view(), name='dashboard_report'),
    path('business-intelligence/', BusinessIntelligenceView.as_view(), name='bi_report'),
    path('cashier-performance/', CashierPerformanceView.as_view(), name='cashier_performance'),
    path('sales-chart/', SalesChartView.as_view(), name='sales_chart'),
    path('sales/', SalesReportView.as_view(), name='sales_report'),
    path('inventory/', InventoryReportView.as_view(), name='inventory_report'),
    path('summary/', SummaryReportView.as_view(), name='summary_report'),
    path('export/csv/', ExportSalesCsvView.as_view(), name='export_sales_csv'),
    path('print/', PrintableReportView.as_view(), name='printable_report'),
]
