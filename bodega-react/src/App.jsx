import { useEffect, useState } from 'react';
import {
  actualizarProducto,
  clearTokens,
  crearProducto,
  eliminarProducto,
  getAccessToken,
  getPerfil,
  getProductos,
  loginConJwt,
} from './services/api';

const estadoInicialForm = {
  codigo: '',
  nombre: '',
  categoria: '',
  proveedor: '',
  ubicacion: '',
  cantidad: 0,
  stock_minimo: 0,
  precio: '',
  estado: 'ACTIVO',
};

export default function App() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [tokenGuardado, setTokenGuardado] = useState(Boolean(getAccessToken()));
  const [perfil, setPerfil] = useState(null);
  const [productos, setProductos] = useState([]);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const [form, setForm] = useState(estadoInicialForm);
  const [editandoId, setEditandoId] = useState(null);
  const [guardandoProd, setGuardandoProd] = useState(false);

  async function cargarDatosBodega() {
    setError('');
    try {
      const [datosPerfil, datosProductos] = await Promise.all([
        getPerfil(),
        getProductos(),
      ]);
      setPerfil(datosPerfil);
      const lista = Array.isArray(datosProductos)
        ? datosProductos
        : datosProductos?.results || [];
      setProductos(lista);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar los datos de la bodega.');
      if (!getAccessToken()) {
        setTokenGuardado(false);
        setPerfil(null);
        setProductos([]);
      }
    }
  }

  useEffect(() => {
    if (tokenGuardado) {
      cargarDatosBodega();
    }
  }, [tokenGuardado]);

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setMensaje('');
    setError('');
    setCargando(true);

    try {
      await loginConJwt(username.trim(), password);
      setTokenGuardado(true);
      setMensaje('Sesión iniciada correctamente con JWT.');
      setPassword('');
    } catch (err) {
      setError(err.message || 'Error al iniciar sesión.');
    } finally {
      setCargando(false);
    }
  }

  function handleLogout() {
    clearTokens();
    setTokenGuardado(false);
    setPerfil(null);
    setProductos([]);
    setEditandoId(null);
    setForm(estadoInicialForm);
    setMensaje('Sesión cerrada.');
    setError('');
  }

  function handleChangeForm(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function prepararEdicion(prod) {
    setMensaje('');
    setError('');
    setEditandoId(prod.id);
    setForm({
      codigo: prod.codigo ?? '',
      nombre: prod.nombre ?? '',
      categoria:
        typeof prod.categoria === 'object' && prod.categoria !== null
          ? prod.categoria.id ?? ''
          : prod.categoria ?? '',
      proveedor:
        typeof prod.proveedor === 'object' && prod.proveedor !== null
          ? prod.proveedor.id ?? ''
          : prod.proveedor ?? '',
      ubicacion: prod.ubicacion ?? '',
      cantidad: prod.cantidad ?? 0,
      stock_minimo: prod.stock_minimo ?? 0,
      precio: prod.precio ?? '',
      estado: prod.estado ?? 'ACTIVO',
    });
  }

  function cancelarEdicion() {
    setEditandoId(null);
    setForm(estadoInicialForm);
  }

  function construirPayload() {
    const codigoLimpio = form.codigo.trim();
    const nombreLimpio = form.nombre.trim();
    const categoriaNum = Number(form.categoria);
    const proveedorNum = Number(form.proveedor);
    const cantidadNum = Number(form.cantidad);
    const stockMinimoNum = Number(form.stock_minimo);

    if (!codigoLimpio || !nombreLimpio) {
      throw new Error('Debes ingresar código y nombre del producto.');
    }

    if (!Number.isInteger(categoriaNum) || categoriaNum <= 0) {
      throw new Error('Ingresa un ID de categoría válido (número entero mayor a 0).');
    }

    if (!Number.isInteger(proveedorNum) || proveedorNum <= 0) {
      throw new Error('Ingresa un ID de proveedor válido (número entero mayor a 0).');
    }

    if (Number.isNaN(cantidadNum) || cantidadNum < 0) {
      throw new Error('La cantidad no puede ser negativa.');
    }

    if (Number.isNaN(stockMinimoNum) || stockMinimoNum < 0) {
      throw new Error('El stock mínimo no puede ser negativo.');
    }

    if (form.precio === '' || Number.isNaN(Number(form.precio)) || Number(form.precio) < 0) {
      throw new Error('Ingresa un precio válido.');
    }

    return {
      codigo: codigoLimpio,
      nombre: nombreLimpio,
      categoria: categoriaNum,
      proveedor: proveedorNum,
      ubicacion: form.ubicacion.trim(),
      cantidad: cantidadNum,
      stock_minimo: stockMinimoNum,
      precio: String(form.precio),
      estado: form.estado,
    };
  }

  async function handleGuardarProducto(e) {
    e.preventDefault();
    setMensaje('');
    setError('');
    setGuardandoProd(true);

    try {
      const payload = construirPayload();

      if (editandoId !== null) {
        await actualizarProducto(editandoId, payload, 'PATCH');
        setMensaje(`Producto #${editandoId} actualizado correctamente.`);
        setEditandoId(null);
      } else {
        await crearProducto(payload);
        setMensaje('Producto creado correctamente en la bodega.');
      }

      setForm(estadoInicialForm);
      await cargarDatosBodega();
    } catch (err) {
      setError(err.message || 'No se pudo guardar el producto.');
    } finally {
      setGuardandoProd(false);
    }
  }

  async function handleAjustarStock(prod, delta) {
    setMensaje('');
    setError('');
    const nuevaCantidad = Math.max(0, Number(prod.cantidad || 0) + delta);
    try {
      await actualizarProducto(prod.id, { cantidad: nuevaCantidad }, 'PATCH');
      setMensaje(`Stock de "${prod.nombre}" actualizado a ${nuevaCantidad}.`);
      await cargarDatosBodega();
    } catch (err) {
      setError(err.message || 'No se pudo actualizar el stock.');
    }
  }

  async function handleEliminar(prod) {
    setMensaje('');
    setError('');
    try {
      await eliminarProducto(prod.id);
      setMensaje(`Producto "${prod.nombre}" eliminado.`);
      if (editandoId === prod.id) {
        cancelarEdicion();
      }
      await cargarDatosBodega();
    } catch (err) {
      setError(err.message || 'No se pudo eliminar el producto.');
    }
  }

  const columnas = productos.length > 0 ? Object.keys(productos[0]) : [];

  return (
    <div style={{ maxWidth: 1100, margin: '2rem auto', padding: '1.5rem', fontFamily: 'sans-serif' }}>
      <h2>Bodega MusicPro — Panel JWT</h2>

      {mensaje && (
        <div
          style={{
            background: '#d1e7dd',
            color: '#0f5132',
            padding: '0.65rem',
            borderRadius: 6,
            marginBottom: '1rem',
          }}
        >
          {mensaje}
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{
            background: '#f8d7da',
            color: '#842029',
            padding: '0.65rem',
            borderRadius: 6,
            marginBottom: '1rem',
          }}
        >
          {error}
        </div>
      )}

      {!tokenGuardado ? (
        <form
          onSubmit={handleLoginSubmit}
          style={{
            maxWidth: 400,
            border: '1px solid #ccc',
            padding: '1.25rem',
            borderRadius: 8,
          }}
        >
          <div style={{ marginBottom: '0.8rem' }}>
            <label htmlFor="username">Usuario</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              style={{ width: '100%', padding: '0.5rem', marginTop: 4, boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="password">Contraseña</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{ width: '100%', padding: '0.5rem', marginTop: 4, boxSizing: 'border-box' }}
            />
          </div>

          <button type="submit" disabled={cargando} style={{ width: '100%', padding: '0.65rem' }}>
            {cargando ? 'Ingresando...' : 'Iniciar sesión'}
          </button>
        </form>
      ) : (
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              border: '1px solid #ccc',
              padding: '1rem',
              borderRadius: 8,
              marginBottom: '1.5rem',
            }}
          >
            <div>
              <strong>Usuario conectado:</strong>{' '}
              {perfil
                ? `${perfil.username || perfil.email || 'Usuario'} (ID: ${perfil.id ?? '-'})`
                : 'Cargando perfil...'}
              {perfil?.is_staff !== undefined && (
                <span style={{ marginLeft: 12 }}>
                  <strong>Rol:</strong>{' '}
                  {perfil.is_superuser
                    ? 'Superusuario'
                    : perfil.is_staff
                      ? 'Staff / Bodega'
                      : 'Usuario'}
                </span>
              )}
            </div>
            <div>
              <button onClick={cargarDatosBodega} style={{ padding: '0.5rem 0.9rem', marginRight: 8 }}>
                Recargar
              </button>
              <button onClick={handleLogout} style={{ padding: '0.5rem 0.9rem' }}>
                Cerrar sesión
              </button>
            </div>
          </div>

          <form
            onSubmit={handleGuardarProducto}
            style={{
              border: '1px solid #ccc',
              padding: '1rem',
              borderRadius: 8,
              marginBottom: '1.5rem',
            }}
          >
            <h3 style={{ marginTop: 0 }}>
              {editandoId !== null ? `Editar producto #${editandoId}` : 'Crear nuevo producto'}
            </h3>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '0.75rem',
                marginBottom: '1rem',
              }}
            >
              <div>
                <label>Código</label>
                <input
                  name="codigo"
                  value={form.codigo}
                  onChange={handleChangeForm}
                  placeholder="Ej: GUIT-001"
                  required
                  style={{ width: '100%', padding: '0.45rem', marginTop: 4, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label>Nombre</label>
                <input
                  name="nombre"
                  value={form.nombre}
                  onChange={handleChangeForm}
                  required
                  style={{ width: '100%', padding: '0.45rem', marginTop: 4, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label>ID Categoría</label>
                <input
                  name="categoria"
                  type="number"
                  min="1"
                  value={form.categoria}
                  onChange={handleChangeForm}
                  placeholder="Ej: 1"
                  required
                  style={{ width: '100%', padding: '0.45rem', marginTop: 4, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label>ID Proveedor</label>
                <input
                  name="proveedor"
                  type="number"
                  min="1"
                  value={form.proveedor}
                  onChange={handleChangeForm}
                  placeholder="Ej: 1"
                  required
                  style={{ width: '100%', padding: '0.45rem', marginTop: 4, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label>Ubicación</label>
                <input
                  name="ubicacion"
                  value={form.ubicacion}
                  onChange={handleChangeForm}
                  placeholder="Ej: PAS-A-EST-01-N1"
                  style={{ width: '100%', padding: '0.45rem', marginTop: 4, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label>Cantidad (Stock)</label>
                <input
                  name="cantidad"
                  type="number"
                  min="0"
                  value={form.cantidad}
                  onChange={handleChangeForm}
                  required
                  style={{ width: '100%', padding: '0.45rem', marginTop: 4, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label>Stock mínimo</label>
                <input
                  name="stock_minimo"
                  type="number"
                  min="0"
                  value={form.stock_minimo}
                  onChange={handleChangeForm}
                  style={{ width: '100%', padding: '0.45rem', marginTop: 4, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label>Precio</label>
                <input
                  name="precio"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.precio}
                  onChange={handleChangeForm}
                  required
                  style={{ width: '100%', padding: '0.45rem', marginTop: 4, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label>Estado</label>
                <select
                  name="estado"
                  value={form.estado}
                  onChange={handleChangeForm}
                  style={{ width: '100%', padding: '0.45rem', marginTop: 4, boxSizing: 'border-box' }}
                >
                  <option value="ACTIVO">ACTIVO</option>
                  <option value="INACTIVO">INACTIVO</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={guardandoProd}
              style={{ padding: '0.55rem 1.1rem', marginRight: 8 }}
            >
              {guardandoProd
                ? 'Guardando...'
                : editandoId !== null
                  ? 'Guardar cambios'
                  : 'Crear producto'}
            </button>

            {editandoId !== null && (
              <button type="button" onClick={cancelarEdicion} style={{ padding: '0.55rem 1rem' }}>
                Cancelar
              </button>
            )}
          </form>

          <h3>Productos en Bodega ({productos.length})</h3>
          {productos.length === 0 ? (
            <p>No hay productos registrados o la lista está vacía.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table border="1" cellPadding="8" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {columnas.map((col) => (
                      <th key={col} style={{ textAlign: 'left' }}>
                        {col}
                      </th>
                    ))}
                    <th style={{ textAlign: 'left' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {productos.map((prod, idx) => (
                    <tr key={prod.id ?? idx}>
                      {columnas.map((col) => (
                        <td key={col}>
                          {typeof prod[col] === 'object' && prod[col] !== null
                            ? JSON.stringify(prod[col])
                            : String(prod[col] ?? '')}
                        </td>
                      ))}
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <button onClick={() => handleAjustarStock(prod, 1)} style={{ marginRight: 4 }}>
                          +1 Stock
                        </button>
                        <button onClick={() => handleAjustarStock(prod, -1)} style={{ marginRight: 4 }}>
                          -1 Stock
                        </button>
                        <button onClick={() => prepararEdicion(prod)} style={{ marginRight: 4 }}>
                          Editar
                        </button>
                        <button onClick={() => handleEliminar(prod)}>Eliminar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}