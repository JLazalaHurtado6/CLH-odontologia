// Siempre ruta relativa: en producción la resuelve Caddy y en desarrollo el proxy de Vite.
const API = '/api';

// La sesión vive en sessionStorage: se borra al cerrar la pestaña.
// 'token' es el código de sesión que devuelve POST /api/auth/login; 'empleado', sus datos.
export const CLAVE_TOKEN = 'token';
export const CLAVE_EMPLEADO = 'empleado';
// Evento que se emite cuando la API rechaza una sesión (vencida, cerrada o reemplazada).
export const EVENTO_SESION_CERRADA = 'clh:sesion-cerrada';

export class ApiError extends Error {
  constructor(mensaje, { status, origen } = {}) {
    super(mensaje);
    this.status = status;
    this.origen = origen; // 'trigger', 'mysql', 'conexion' o 'red'
  }
}

export async function api(ruta, { metodo = 'GET', cuerpo } = {}) {
  const opciones = { method: metodo, headers: {} };
  const token = sessionStorage.getItem(CLAVE_TOKEN);
  if (token) {
    opciones.headers['Authorization'] = `Bearer ${token}`;
  }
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
    // Con un código de sesión enviado, un 401 significa que la sesión ya no sirve:
    // se borra y la app vuelve a la pantalla de inicio de sesión.
    if (respuesta.status === 401 && token) {
      sessionStorage.removeItem(CLAVE_TOKEN);
      sessionStorage.removeItem(CLAVE_EMPLEADO);
      window.dispatchEvent(new Event(EVENTO_SESION_CERRADA));
    }
    let mensaje = datos?.detail ?? `Error ${respuesta.status}`;
    if (Array.isArray(mensaje)) {
      // 422: lista de validaciones de FastAPI
      mensaje = mensaje.map((e) => `${e.loc.at(-1)}: ${e.msg}`).join(' · ');
    }
    throw new ApiError(mensaje, { status: respuesta.status, origen: datos?.origen });
  }
  return datos;
}
