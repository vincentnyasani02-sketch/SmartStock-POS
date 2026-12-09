from django.conf import settings
from django.views.generic import TemplateView

from accounts.models import StoreSettings
from inventory.models import Product
from payments.models import MpesaPayment
from sales.models import Customer, Sale


class HomePortalView(TemplateView):
    template_name = 'home.html'

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context.update({
            'store': StoreSettings.get_solo(),
            'daraja_env': settings.MPESA_ENVIRONMENT,
            'product_count': Product.objects.filter(is_active=True).count(),
            'sale_count': Sale.objects.filter(status=Sale.Status.COMPLETED).count(),
            'payment_count': MpesaPayment.objects.count(),
            'customer_count': Customer.objects.count(),
        })
        return context
