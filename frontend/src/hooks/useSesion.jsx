import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, CLAVE_EMPLEADO, CLAVE_TOKEN, EVENTO_SESION_CERRADA } from '../api/client.js';
import { puedeVer } from '../utils/permisos.js';

// Sesión del empleado que usa la app (POST /api/auth/login, GET /api/auth/yo, POST /api/auth/logout).
// - empleado: { id_empleado, nombre, cargo, correo } o null si no hay sesión.
// - verificando: true mientras se comprueba con la API la sesión guardada al recargar la página.
// - puede(seccion): si el cargo del empleado tiene acceso a esa sección del menú.
const SesionContexto = createContext(null);

function leerEmpleadoGuardado() {
  if (!sessionStorage.getItem(CLAVE_TOKEN)) return null;
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE_EMPLEADO));
  } catch {
    return null;
  }
}

function borrarSesionGuardada() {
  sessionStorage.removeItem(CLAVE_TOKEN);
  sessionStorage.removeItem(CLAVE_EMPLEADO);
}

export function SesionProvider({ children }) {
  const [empleado, setEmpleado] = useState(leerEmpleadoGuardado);
  const [verificando, setVerificando] = useState(() => Boolean(sessionStorage.getItem(CLAVE_TOKEN)));

  // Al cargar la app con una sesión guardada, la API confirma que sigue activa.
  // Si respondió 401, client.js ya la borró y emitió el evento; un error de red la conserva.
  useEffect(() => {
    if (!sessionStorage.getItem(CLAVE_TOKEN)) return;
    api('/auth/yo')
      .then((datos) => {
        const { id_empleado, nombre, cargo, correo } = datos;
        const actual = { id_empleado, nombre, cargo, correo };
        sessionStorage.setItem(CLAVE_EMPLEADO, JSON.stringify(actual));
        setEmpleado(actual);
      })
      .catch(() => {})
      .finally(() => setVerificando(false));
  }, []);

  // Cualquier petición que reciba 401 con sesión cierra la sesión en toda la app.
  useEffect(() => {
    const alCerrar = () => setEmpleado(null);
    window.addEventListener(EVENTO_SESION_CERRADA, alCerrar);
    return () => window.removeEventListener(EVENTO_SESION_CERRADA, alCerrar);
  }, []);

  const iniciarSesion = useCallback(async (correo, contrasena) => {
    const datos = await api('/auth/login', { metodo: 'POST', cuerpo: { correo, contrasena } });
    sessionStorage.setItem(CLAVE_TOKEN, datos.token);
    sessionStorage.setItem(CLAVE_EMPLEADO, JSON.stringify(datos.empleado));
    setEmpleado(datos.empleado);
    return datos.empleado;
  }, []);

  const cerrarSesion = useCallback(async () => {
    await api('/auth/logout', { metodo: 'POST' }).catch(() => {});
    borrarSesionGuardada();
    setEmpleado(null);
  }, []);

  // puede('reportes') -> true si el cargo del empleado tiene esa sección (utils/permisos.js)
  const puede = useCallback((seccion) => puedeVer(empleado?.cargo, seccion), [empleado]);

  const valor = useMemo(
    () => ({ empleado, verificando, iniciarSesion, cerrarSesion, puede }),
    [empleado, verificando, iniciarSesion, cerrarSesion, puede],
  );
  return <SesionContexto.Provider value={valor}>{children}</SesionContexto.Provider>;
}

export function useSesion() {
  const contexto = useContext(SesionContexto);
  if (!contexto) throw new Error('useSesion debe usarse dentro de <SesionProvider>');
  return contexto;
}
