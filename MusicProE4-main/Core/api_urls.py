from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import api_views

router = DefaultRouter()
router.register('products', api_views.ProductoViewSet, basename='api-products')

urlpatterns = [
    path('auth/login/', TokenObtainPairView.as_view(), name='api-token-obtain'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='api-token-refresh'),
    path('auth/me/', api_views.sesion_actual, name='api-auth-me'),
    path('companion/products/', api_views.companero_productos, name='companion-products'),
    path('companion/stock/<str:codigo>/', api_views.companero_stock, name='companion-stock'),
    path('companion/exchanges/', api_views.companero_intercambio, name='companion-exchanges'),
    path('', include(router.urls)),
]