import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Inicio from './pages/Inicio.jsx';
import Pacientes from './pages/Pacientes.jsx';
import PacienteNuevo from './pages/PacienteNuevo.jsx';
import PacienteFicha from './pages/PacienteFicha.jsx';
import NoEncontrada from './pages/NoEncontrada.jsx';

// No usar /api, /docs, /redoc ni /openapi.json como rutas: Caddy las envía a la API.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="pacientes" element={<Pacientes />} />
        <Route path="pacientes/nuevo" element={<PacienteNuevo />} />
        <Route path="pacientes/:id" element={<PacienteFicha />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  );
}
