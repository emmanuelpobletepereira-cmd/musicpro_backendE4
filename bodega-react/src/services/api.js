const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export function saveTokens({ access, refresh }) {
    if (access) localStorage.setItem('access_token', access);
    if (refresh) localStorage.setItem('refresh_token', refresh);
}

export function clearTokens() {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
}

export function getAccessToken() {
    return localStorage.getItem('access_token') || '';
}

async function parseJsonSafe(response) {
    try {
        return await response.json();
    } catch {
        return null;
    }
}

export async function loginConJwt(username, password) {
    let response;
    try {
        response = await fetch(`${API_BASE}/api/v0/auth/login/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
            },
            body: JSON.stringify({ username, password }),
        });
    } catch {
        throw new Error('No se pudo conectar con Django en http://127.0.0.1:8000.');
    }

    const data = await parseJsonSafe(response);

    if (!response.ok) {
        if (response.status === 401) {
            throw new Error(data?.detail || 'Usuario o contraseña incorrectos (HTTP 401).');
        }
        throw new Error(data?.detail || `Error al iniciar sesión (HTTP ${response.status}).`);
    }

    saveTokens({ access: data.access, refresh: data.refresh });
    return data;
}

export async function authFetch(endpoint, options = {}) {
    const token = getAccessToken();
    const headers = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(options.headers || {}),
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers,
    });

    const data = await parseJsonSafe(response);

    if (!response.ok) {
        if (response.status === 401) {
            clearTokens();
            throw new Error('Tu sesión expiró o el token no es válido (HTTP 401).');
        }
        throw new Error(data?.detail || JSON.stringify(data) || `Error HTTP ${response.status}`);
    }

    return data;
}

export function getPerfil() {
    return authFetch('/api/v0/auth/me/');
}

export function getProductos() {
    return authFetch('/api/v0/products/');
}

export function crearProducto(payload) {
    return authFetch('/api/v0/products/', {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}

export function actualizarProducto(id, payload, method = 'PATCH') {
    return authFetch(`/api/v0/products/${id}/`, {
        method,
        body: JSON.stringify(payload),
    });
}

export function eliminarProducto(id) {
    return authFetch(`/api/v0/products/${id}/`, {
        method: 'DELETE',
    });
}