from rest_framework import serializers

from .models import Producto


class ProductoSerializer(serializers.ModelSerializer):
    categoria_nombre = serializers.CharField(source='categoria.nombre', read_only=True)
    marca_nombre = serializers.CharField(source='marca.nombre', read_only=True)
    proveedor_nombre = serializers.CharField(source='proveedor.nombre', read_only=True)

    class Meta:
        model = Producto
        fields = [
            'id', 'codigo', 'nombre', 'categoria', 'categoria_nombre',
            'marca', 'marca_nombre', 'proveedor', 'proveedor_nombre',
            'ubicacion', 'cantidad', 'stock_minimo', 'precio', 'estado',
        ]


class ProductoExternoSerializer(serializers.ModelSerializer):
    categoria = serializers.CharField(source='categoria.nombre', read_only=True)

    class Meta:
        model = Producto
        fields = ['id', 'codigo', 'nombre', 'categoria', 'cantidad', 'estado']


class DetalleIntercambioSerializer(serializers.Serializer):
    producto_id = serializers.IntegerField(min_value=1)
    cantidad = serializers.IntegerField(min_value=1)


class IntercambioSerializer(serializers.Serializer):
    sucursal_id = serializers.IntegerField(min_value=1)
    observaciones = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    items = DetalleIntercambioSerializer(many=True, allow_empty=False)

    def validate_items(self, items):
        ids = [item['producto_id'] for item in items]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError('No repitas el mismo producto en un intercambio.')
        return items