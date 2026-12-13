# API RESTful · Integración entre bodegas

Se añadieron módulos API separados; las vistas, modelos y pantallas anteriores de Bodega no se reemplazaron.

## Dependencias y ejecución

```powershell
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Se usan Django REST Framework y Simple JWT. El acceso requiere JWT Bearer. El token de acceso dura 30 minutos y el refresh dura un día.

## API interna `/api/v0/`

Autenticar:
`POST /api/v0/auth/login/`

```json
{"username": "operador", "password": "tu_clave"}
```

Respuesta: `access` y `refresh`.

Enviar en las siguientes solicitudes:
`Authorization: Bearer <access>`

| Método | Ruta | Función |
|---|---|---|
| GET | `/api/v0/products/` | Listar productos |
| POST | `/api/v0/products/` | Crear producto |
| GET | `/api/v0/products/{id}/` | Consultar producto |
| PUT/PATCH | `/api/v0/products/{id}/` | Actualizar producto |
| DELETE | `/api/v0/products/{id}/` | Eliminar producto |
| POST | `/api/v0/auth/refresh/` | Renovar access token |

El CRUD usa el modelo `Producto` y Django ORM. Las relaciones `categoria`, `marca` y `proveedor` reciben sus IDs. Para crear un producto se deben enviar los campos obligatorios del modelo, incluyendo `codigo`, `nombre`, `categoria`, `ubicacion`, `cantidad` y `stock_minimo`.

## Servicios publicados para la otra bodega `/api/v1/`

Todos requieren JWT Bearer y permisos Django: `bodega.view_producto` para catálogo/stock y `bodega.add_solicitud` para registrar intercambios. Asigna esos permisos al usuario técnico que utilizará la otra bodega.

| Método | Ruta | Función |
|---|---|---|
| GET | `/api/v1/products/` | Catálogo activo con código, nombre, categoría y stock |
| GET | `/api/v1/stock/{codigo}/` | Consulta de existencias de un producto |
| POST | `/api/v1/exchanges/` | Registra una solicitud de intercambio |

Ejemplo POST `/api/v1/exchanges/`:

```json
{
  "sucursal_id": 1,
  "observaciones": "Intercambio solicitado por bodega asociada",
  "items": [
    {"producto_id": 15, "cantidad": 3},
    {"producto_id": 18, "cantidad": 2}
  ]
}
```

La respuesta `201 Created` devuelve `resultado`, `solicitud_id` y `estado`. El registro utiliza `guardar_solicitud()` y el flujo existente de solicitudes. **Registrar el intercambio no descuenta stock**: el descuento ocurre cuando un usuario autorizado aprueba y despacha la solicitud desde el flujo existente.

## Consumo de los tres servicios de la bodega del compañero

El proyecto incorpora un cliente HTTP en `Core/cliente_api_externa.py` y tres rutas protegidas para invocarlo desde el propio Django:

| Método | Ruta local | Servicio remoto que invoca |
|---|---|---|
| GET | `/api/v0/companion/products/` | `GET /api/v1/products/` |
| GET | `/api/v0/companion/stock/{codigo}/` | `GET /api/v1/stock/{codigo}/` |
| POST | `/api/v0/companion/exchanges/` | `POST /api/v1/exchanges/` |

Configurar en el entorno del servidor:

```powershell
$env:API_COMPANERO_URL = 'http://IP_O_DOMINIO_DEL_COMPANERO:8000'
$env:API_COMPANERO_TOKEN = 'JWT_ACCESS_DEL_COMPANERO'
```

`API_COMPANERO_URL` es la dirección base, sin `/api/v1/`. El token debe ser emitido por el servidor del compañero. Las rutas, nombres de campos y estructura JSON deben coincidir en ambos proyectos; si el compañero usa otra estructura, se debe adaptar únicamente `Core/cliente_api_externa.py` y la validación correspondiente. Los errores remotos 401/403 se informan y los fallos de conexión o respuestas no exitosas se devuelven como 502.

## Códigos HTTP principales

- `200`: consulta o actualización correcta.
- `201`: producto o solicitud de intercambio creada.
- `204`: eliminación correcta.
- `400`: JSON o datos no válidos.
- `401`: JWT ausente, inválido o vencido.
- `403`: usuario autenticado sin permiso.
- `404`: recurso inexistente.
- `502`: error al comunicarse con la API del compañero.

## Límites pendientes antes de la evaluación

1. Entregar al compañero la URL pública de esta API, un usuario habilitado y su JWT; no publicar el token en GitHub.
2. Recibir la URL y el token del compañero y configurarlos en el servidor propio.
3. Confirmar con el compañero que sus tres rutas y JSON coinciden con el contrato anterior.
4. Conectar una interfaz React o Android a `/api/v0/`. El proyecto adjunto contiene actualmente pantallas HTML Django, no un frontend React/Android conectado por JWT.
5. Ejecutar pruebas reales entre ambos servidores y completar evidencias y la planilla Excel de endpoints/resultados. Los endpoints implementados no equivalen por sí solos a pruebas de integración realizadas.

La API usa JWT y permisos de autenticación; para producción también se debe configurar `DEBUG=False`, `ALLOWED_HOSTS`, HTTPS y una `DJANGO_SECRET_KEY` privada.
