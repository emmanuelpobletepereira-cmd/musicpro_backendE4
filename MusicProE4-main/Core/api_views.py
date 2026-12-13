from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import DjangoModelPermissions, IsAuthenticated
from rest_framework.response import Response

from .api_serializers import (
    IntercambioSerializer,
    ProductoExternoSerializer,
    ProductoSerializer,
)
from .cliente_api_externa import (
    ErrorAPICompanero,
    consultar_stock_companero,
    enviar_intercambio_companero,
    listar_productos_companero,
)
from .models import Producto, Solicitud
from .services_bodega import guardar_solicitud


def _tiene_permiso(user, modelo, accion):
    return user.has_perm(f'{modelo._meta.app_label}.{accion}_{modelo._meta.model_name}')


class ProductoViewSet(viewsets.ModelViewSet):
    """CRUD interno de productos para el frontend propio."""
    serializer_class = ProductoSerializer
    permission_classes = [IsAuthenticated, DjangoModelPermissions]
    queryset = Producto.objects.select_related(
        'categoria', 'marca', 'proveedor'
    ).order_by('codigo', 'pk')


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def sesion_actual(request):
    """Devuelve información básica del usuario autenticado con JWT."""
    usuario = request.user
    return Response({
        'id': usuario.pk,
        'username': usuario.username,
        'email': usuario.email,
        'is_staff': usuario.is_staff,
        'grupos': list(usuario.groups.values_list('name', flat=True)),
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def productos_externos(request):
    """Servicio 1 (Proveedor): catálogo de productos disponibles."""
    if not _tiene_permiso(request.user, Producto, 'view'):
        return Response(
            {'detail': 'No tienes permiso para consultar productos.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    productos = Producto.objects.filter(estado='ACTIVO').select_related(
        'categoria'
    ).order_by('codigo')
    return Response(ProductoExternoSerializer(productos, many=True).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def stock_externo(request, codigo):
    """Servicio 2 (Proveedor): consulta de existencias por código de producto."""
    if not _tiene_permiso(request.user, Producto, 'view'):
        return Response(
            {'detail': 'No tienes permiso para consultar existencias.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    producto = get_object_or_404(Producto, codigo=codigo, estado='ACTIVO')
    return Response({
        'codigo': producto.codigo,
        'nombre': producto.nombre,
        'stock_disponible': producto.cantidad,
        'unidad': 'unidad',
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def crear_intercambio(request):
    """Servicio 3 (Proveedor): registra una solicitud de intercambio sin alterar stock."""
    if not _tiene_permiso(request.user, Solicitud, 'add'):
        return Response(
            {'detail': 'No tienes permiso para registrar intercambios.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    serializer = IntercambioSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    datos = serializer.validated_data
    try:
        solicitud = guardar_solicitud(
            sucursal_id=datos['sucursal_id'],
            observaciones=datos.get('observaciones', ''),
            lineas=[
                (item['producto_id'], item['cantidad'])
                for item in datos['items']
            ],
        )
    except DjangoValidationError as exc:
        return Response(
            {'detail': exc.messages},
            status=status.HTTP_400_BAD_REQUEST,
        )
    except IntegrityError:
        return Response(
            {'detail': 'No se pudo registrar el intercambio.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response({
        'resultado': 'intercambio_registrado',
        'solicitud_id': solicitud.pk,
        'estado': solicitud.estado,
        'mensaje': 'Solicitud recibida. El stock no se modifica hasta su despacho.',
    }, status=status.HTTP_201_CREATED)


# Servicios como Cliente hacia la API /api/v1/ de la bodega compañera.
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def companero_productos(request):
    try:
        return Response(listar_productos_companero())
    except ErrorAPICompanero as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def companero_stock(request, codigo):
    try:
        return Response(consultar_stock_companero(codigo))
    except ErrorAPICompanero as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def companero_intercambio(request):
    try:
        respuesta_externa = enviar_intercambio_companero(request.data)
        return Response(respuesta_externa, status=status.HTTP_200_OK)
    except ErrorAPICompanero as exc:
        mensaje = str(exc)
        if '401' in mensaje:
            codigo_http = status.HTTP_401_UNAUTHORIZED
        elif '403' in mensaje:
            codigo_http = status.HTTP_403_FORBIDDEN
        else:
            codigo_http = status.HTTP_502_BAD_GATEWAY
        return Response({'detail': mensaje}, status=codigo_http)