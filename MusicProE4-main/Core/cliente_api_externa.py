"""Cliente HTTP para consumir la API v1 de la bodega del compañero."""
import os

import requests


class ErrorAPICompanero(Exception):
    pass


def _solicitud(metodo, ruta, datos=None):
    base = os.environ.get('API_COMPANERO_URL', '').rstrip('/')
    token = os.environ.get('API_COMPANERO_TOKEN', '').strip()
    if not base or not token:
        raise ErrorAPICompanero(
            'Falta configurar API_COMPANERO_URL y API_COMPANERO_TOKEN.'
        )
    try:
        respuesta = requests.request(
            metodo,
            f'{base}/api/v1/{ruta.lstrip("/")}',
            json=datos,
            headers={
                'Authorization': f'Bearer {token}',
                'Accept': 'application/json',
            },
            timeout=10,
        )
    except requests.RequestException as exc:
        raise ErrorAPICompanero('No fue posible conectar con la bodega externa.') from exc

    if respuesta.status_code in (401, 403):
        raise ErrorAPICompanero(
            f'La bodega externa rechazó la autenticación o los permisos ({respuesta.status_code}).'
        )
    if not respuesta.ok:
        raise ErrorAPICompanero(
            f'La bodega externa respondió con HTTP {respuesta.status_code}: {respuesta.text[:300]}'
        )
    if respuesta.status_code == 204:
        return None
    try:
        return respuesta.json()
    except ValueError as exc:
        raise ErrorAPICompanero('La API externa no devolvió JSON válido.') from exc


def listar_productos_companero():
    return _solicitud('GET', 'products/')


def consultar_stock_companero(codigo):
    return _solicitud('GET', f'stock/{codigo}/')


def enviar_intercambio_companero(datos):
    return _solicitud('POST', 'exchanges/', datos)