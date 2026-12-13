import random
from decimal import Decimal
from django.apps import apps
from django.core.management.base import BaseCommand
from django.db import transaction
from faker import Faker


MARCAS = [
    "Fender", "Gibson", "Yamaha", "Ibanez", "Roland",
    "Korg", "Shure", "Boss", "Pearl", "Cort",
    "PRS", "Epiphone", "Mapex", "Casio", "Sennheiser",
]

CATEGORIAS_INSTRUMENTOS = [
    ("Guitarras Electricas", "Guitarra Electrica", "GTR"),
    ("Guitarras Acusticas", "Guitarra Acustica", "GTR"),
    ("Bajos Electricos", "Bajo Electrico", "BAJ"),
    ("Teclados y Pianos", "Teclado MIDI", "TEC"),
    ("Teclados y Pianos", "Piano Digital", "TEC"),
    ("Baterias y Percusion", "Bateria Acustica", "BAT"),
    ("Pedales y Efectos", "Pedal de Efectos", "PED"),
    ("Amplificadores", "Amplificador", "AMP"),
    ("Audio y Microfonos", "Microfono Dinamico", "MIC"),
    ("Cuerdas Folkloricas", "Ukelele Concierto", "UKE"),
]

PROVEEDORES_BASE = [
    ("Audiomusica Distribucion", "76111222-3"),
    ("Importadora Musical Andes", "76222333-4"),
    ("ProSound Chile SpA", "76333444-5"),
    ("Casa Amarilla Instrumentos", "76444555-6"),
    ("MusicImport Santiago", "76555666-7"),
]


class Command(BaseCommand):
    help = "Puebla 10.000 instrumentos musicales en bodega_producto usando Faker"

    def add_arguments(self, parser):
        parser.add_argument(
            "--cantidad",
            type=int,
            default=10000,
            help="Cantidad de instrumentos a generar (por defecto 10000)",
        )
        parser.add_argument(
            "--lote",
            type=int,
            default=1000,
            help="Tamano de lote para bulk_create",
        )

    def handle(self, *args, **options):
        total = options["cantidad"]
        tamano_lote = options["lote"]
        fake = Faker("es_CL")
        fake.unique.clear()

        Producto = apps.get_model("bodega", "Producto")
        Categoria = apps.get_model("bodega", "Categoria")
        Marca = apps.get_model("bodega", "Marca")
        Proveedor = apps.get_model("bodega", "Proveedor")

        campo_estado = Producto._meta.get_field("estado")
        if campo_estado.choices:
            estados_validos = [c[0] for c in campo_estado.choices]
        elif campo_estado.default is not None:
            estados_validos = [campo_estado.default]
        else:
            estados_validos = ["ACTIVO"]

        marcas_objs = [
            Marca.objects.get_or_create(nombre=m)[0] for m in MARCAS
        ]
        categorias_map = {}
        for cat_nombre, _, _ in CATEGORIAS_INSTRUMENTOS:
            if cat_nombre not in categorias_map:
                categorias_map[cat_nombre] = Categoria.objects.get_or_create(
                    nombre=cat_nombre
                )[0]

        proveedores_objs = [
            Proveedor.objects.get_or_create(
                nombre=nombre_prov,
                defaults={"rut": rut_prov},
            )[0]
            for nombre_prov, rut_prov in PROVEEDORES_BASE
        ]

        existentes = Producto.objects.count()
        objetos = []
        self.stdout.write(
            f"Generando {total} instrumentos musicales con Faker (actuales en BD: {existentes})..."
        )

        for i in range(1, total + 1):
            cat_nombre, tipo_inst, prefijo = random.choice(CATEGORIAS_INSTRUMENTOS)
            marca_obj = random.choice(marcas_objs)
            categoria_obj = categorias_map[cat_nombre]
            proveedor_obj = random.choice(proveedores_objs)

            modelo = fake.bothify(text="??-###").upper()
            sufijo_unico = fake.unique.lexify(text="????").upper()
            codigo = f"{prefijo}-{existentes + i:05d}-{sufijo_unico}"
            nombre = f"{tipo_inst} {marca_obj.nombre} {modelo}"

            pasillo = random.choice(["A", "B", "C", "D", "E"])
            estante = random.randint(1, 25)
            nivel = random.randint(1, 5)
            ubicacion = f"PAS-{pasillo}-EST-{estante:02d}-N{nivel}"

            stock_minimo = random.choice([3, 5, 10, 15])
            cantidad = random.randint(0, 120)
            precio = Decimal(random.randrange(29990, 1999990, 5000))
            estado = random.choice(estados_validos)

            objetos.append(
                Producto(
                    codigo=codigo,
                    nombre=nombre,
                    categoria=categoria_obj,
                    marca=marca_obj,
                    proveedor=proveedor_obj,
                    ubicacion=ubicacion,
                    cantidad=cantidad,
                    stock_minimo=stock_minimo,
                    precio=precio,
                    estado=estado,
                )
            )

            if len(objetos) >= tamano_lote:
                with transaction.atomic():
                    Producto.objects.bulk_create(objetos, batch_size=tamano_lote)
                objetos.clear()

        if objetos:
            with transaction.atomic():
                Producto.objects.bulk_create(objetos, batch_size=tamano_lote)

        total_final = Producto.objects.count()
        self.stdout.write(
            self.style.SUCCESS(
                f"Listo: se insertaron {total} instrumentos. Total en bodega_producto: {total_final}"
            )
        )
