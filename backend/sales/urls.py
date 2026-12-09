from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import CustomerViewSet, SaleViewSet, VerifyReceiptView

router = DefaultRouter()
router.register('customers', CustomerViewSet, basename='customer')
router.register('', SaleViewSet, basename='sale')

urlpatterns = [
    path('verify/<str:receipt_number>/', VerifyReceiptView.as_view(), name='verify_receipt'),
    path('', include(router.urls)),
]
