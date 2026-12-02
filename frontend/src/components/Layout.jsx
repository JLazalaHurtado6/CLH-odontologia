import { NavLink, Outlet } from 'react-router-dom';

// Cada paso del proyecto agrega aquí su enlace (Pacientes, Controles, Personal...).
const MENU = [
  { ruta: '/', texto: 'Inicio' },
  { ruta: '/pacientes', texto: 'Pacientes' },
  { ruta: '/reportes', texto: 'Reportes' },
  { ruta: '/personal', texto: 'Personal' },
  { ruta: '/catalogo', texto: 'Catálogo' },
];

export default function Layout() {
  return (
    <div className="app">
      <aside className="lateral">
        <div className="marca">
          <span className="marca-sigla">CLH</span>
          <span className="marca-nombre">Odontología</span>
        </div>
        <nav aria-label="Principal">
          {MENU.map((m) => (
            <NavLink key={m.ruta} to={m.ruta} end={m.ruta === '/'} className="enlace">
              {m.texto}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="contenido">
        <Outlet />
      </main>
    </div>
  );
}
