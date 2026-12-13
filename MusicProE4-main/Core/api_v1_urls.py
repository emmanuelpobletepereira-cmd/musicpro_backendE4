from django.urls import path

from . import api_views

urlpatterns = [
    path('products/', api_views.productos_externos, name='api-v1-products'),
    path('stock/<str:codigo>/', api_views.stock_externo, name='api-v1-stock'),
    path('exchanges/', api_views.crear_intercambio, name='api-v1-exchanges'),
]
