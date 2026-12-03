import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { useSesion } from '../hooks/useSesion.jsx';
import Avatar from './Avatar.jsx';
import { CARGOS } from './FormularioEmpleado.jsx';
import Icono from './Icono.jsx';

// Cada paso del proyecto agrega aquí su enlace.
const MENU = [
  { ruta: '/', texto: 'Inicio', icono: 'inicio' },
  { ruta: '/pacientes', texto: 'Pacientes', icono: 'pacientes' },
  { ruta: '/reportes', texto: 'Reportes', icono: 'reportes' },
  { ruta: '/personal', texto: 'Personal', icono: 'personal' },
  { ruta: '/catalogo', texto: 'Catálogo', icono: 'catalogo' },
];

// Estado de la conexión con la base (GET /api/salud), visible en todas las pantallas
function Conexion() {
  const { datos, error, recargar } = useApi('/salud');
  if (error) {
    return (
      <p className="conexion conexion-error" role="alert">
        <span className="punto" aria-hidden="true" />
        <span>Sin conexión con la base. <button type="button" className="enlace-boton" onClick={recargar}>Reintentar</button></span>
      </p>
    );
  }
  if (!datos) {
    return <p className="conexion"><span className="punto punto-espera" aria-hidden="true" />Conectando…</p>;
  }
  return (
    <p className="conexion" title={`Base ${datos.base}`}>
      <span className="punto" aria-hidden="true" />
      MySQL {datos.version} conectado
    </p>
  );
}

// Empleado con sesión iniciada, con accesos para cambiar su contraseña y cerrar sesión
function Usuario() {
  const { empleado, cerrarSesion } = useSesion();
  const navegar = useNavigate();
  const [saliendo, setSaliendo] = useState(false);
  if (!empleado) return null;

  async function salir() {
    setSaliendo(true);
    await cerrarSesion();
    navegar('/login', { replace: true });
  }

  return (
    <div className="usuario">
      <Avatar nombre={empleado.nombre} />
      <div className="usuario-datos">
        <strong title={empleado.correo}>{empleado.nombre}</strong>
        <span>{CARGOS[empleado.cargo] ?? empleado.cargo}</span>
      </div>
      <div className="usuario-acciones">
        <NavLink to="/contrasena" className="usuario-boton" title="Cambiar contraseña" aria-label="Cambiar contraseña">
          <Icono nombre="llave" />
        </NavLink>
        <button type="button" className="usuario-boton" onClick={salir} disabled={saliendo}
                title="Cerrar sesión" aria-label="Cerrar sesión">
          <Icono nombre="salir" />
        </button>
      </div>
    </div>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  return (
    <div className="app">
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <aside className="lateral">
        <div className="marca">
          <Icono nombre="diente" className="marca-icono" />
          <span>
            <span className="marca-sigla">CLH</span>
            <span className="marca-nombre">Odontología</span>
          </span>
        </div>
        <nav aria-label="Principal">
          {MENU.map((m) => (
            <NavLink key={m.ruta} to={m.ruta} end={m.ruta === '/'} className="enlace">
              <Icono nombre={m.icono} />
              <span>{m.texto}</span>
            </NavLink>
          ))}
        </nav>
        <Conexion />
        <Usuario />
      </aside>
      <main className="contenido" id="contenido">
        {/* La clave hace que cada pantalla entre con una transición corta */}
        <div className="pagina" key={pathname}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
