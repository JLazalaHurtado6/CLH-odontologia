// Siempre ruta relativa: en producción la resuelve Caddy y en desarrollo el proxy de Vite.
const API = '/api';

export class ApiError extends Error {
  constructor(mensaje, { status, origen } = {}) {
    super(mensaje);
    this.status = status;
    this.origen = origen; // 'trigger', 'mysql', 'conexion' o 'red'
  }
}

export async function api(ruta, { metodo = 'GET', cuerpo } = {}) {
  const opciones = { method: metodo, headers: {} };
  if (cuerpo !== undefined) {
    opciones.headers['Content-Type'] = 'application/json';
    opciones.body = JSON.stringify(cuerpo);
  }

  let respuesta;
  try {
    respuesta = await fetch(API + ruta, opciones);
  } catch {
    throw new ApiError('No se pudo contactar con el servidor.', { origen: 'red' });
  }

  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    let mensaje = datos?.detail ?? `Error ${respuesta.status}`;
    if (Array.isArray(mensaje)) {
      // 422: lista de validaciones de FastAPI
      mensaje = mensaje.map((e) => `${e.loc.at(-1)}: ${e.msg}`).join(' · ');
    }
    throw new ApiError(mensaje, { status: respuesta.status, origen: datos?.origen });
  }
  return datos;
}
