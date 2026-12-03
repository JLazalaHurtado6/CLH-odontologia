import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { Cargando } from './components/Estado.jsx';
import Inicio from './pages/Inicio.jsx';
import Pacientes from './pages/Pacientes.jsx';
import PacienteNuevo from './pages/PacienteNuevo.jsx';
import PacienteFicha from './pages/PacienteFicha.jsx';
import NoEncontrada from './pages/NoEncontrada.jsx';
import Reportes from './pages/Reportes.jsx';
import Personal from './pages/Personal.jsx';
import Catalogo from './pages/Catalogo.jsx';
import Login from './pages/Login.jsx';
import CambiarContrasena from './pages/CambiarContrasena.jsx';
import SinAcceso from './pages/SinAcceso.jsx';
import { useSesion } from './hooks/useSesion.jsx';
import { rutaInicial } from './utils/permisos.js';

// El odontograma usa Three.js (pesado): se descarga solo al abrir esa página.
const PacienteOdontograma = lazy(() => import('./pages/PacienteOdontograma.jsx'));

// Las pantallas de la clínica solo se muestran con sesión iniciada; sin sesión se abre /login
// y, al entrar, se vuelve a la página que se había pedido.
function RequiereSesion({ children }) {
  const { empleado, verificando } = useSesion();
  const location = useLocation();
  if (verificando) return <Cargando texto="Comprobando la sesión…" />;
  if (!empleado) return <Navigate to="/login" replace state={{ desde: location }} />;
  return children;
}

// Cada sección solo se abre si el cargo la tiene (utils/permisos.js). Así una dirección escrita
// a mano, como /personal, tampoco entra.
function SoloPara({ seccion, children }) {
  const { puede } = useSesion();
  return puede(seccion) ? children : <SinAcceso seccion={seccion} />;
}

// La raíz muestra Inicio a quien lo tiene; a los demás los lleva a su primera sección.
function PaginaInicial() {
  const { empleado, puede } = useSesion();
  return puede('inicio') ? <Inicio /> : <Navigate to={rutaInicial(empleado.cargo)} replace />;
}

// No usar /api, /docs, /redoc ni /openapi.json como rutas: Caddy las envía a la API.
export default function App() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route element={<RequiereSesion><Layout /></RequiereSesion>}>
        <Route index element={<PaginaInicial />} />
        <Route path="pacientes" element={<SoloPara seccion="pacientes"><Pacientes /></SoloPara>} />
        <Route path="pacientes/nuevo" element={<SoloPara seccion="pacientes"><PacienteNuevo /></SoloPara>} />
        <Route path="pacientes/:id" element={<SoloPara seccion="pacientes"><PacienteFicha /></SoloPara>} />
        <Route path="pacientes/:id/odontograma" element={
          <SoloPara seccion="pacientes">
            <Suspense fallback={<Cargando texto="Cargando odontograma…" />}><PacienteOdontograma /></Suspense>
          </SoloPara>
        } />
        <Route path="reportes" element={<SoloPara seccion="reportes"><Reportes /></SoloPara>} />
        <Route path="personal" element={<SoloPara seccion="personal"><Personal /></SoloPara>} />
        <Route path="catalogo" element={<SoloPara seccion="catalogo"><Catalogo /></SoloPara>} />
        <Route path="contrasena" element={<CambiarContrasena />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  );
}
