import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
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

// El odontograma usa Three.js (pesado): se descarga solo al abrir esa página.
const PacienteOdontograma = lazy(() => import('./pages/PacienteOdontograma.jsx'));

// No usar /api, /docs, /redoc ni /openapi.json como rutas: Caddy las envía a la API.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="pacientes" element={<Pacientes />} />
        <Route path="pacientes/nuevo" element={<PacienteNuevo />} />
        <Route path="pacientes/:id" element={<PacienteFicha />} />
        <Route path="pacientes/:id/odontograma" element={
          <Suspense fallback={<Cargando texto="Cargando odontograma…" />}><PacienteOdontograma /></Suspense>
        } />
        <Route path="reportes" element={<Reportes />} />
        <Route path="personal" element={<Personal />} />
        <Route path="catalogo" element={<Catalogo />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  );
}
