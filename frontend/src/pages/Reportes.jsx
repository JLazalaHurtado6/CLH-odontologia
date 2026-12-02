import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { Cargando, ErrorApi, Vacio } from '../components/Estado.jsx';
import { capitalizar } from '../utils/formato.js';

// Cada pestaña consulta una vista de la base (GET /api/vistas/{nombre}).
// Las columnas son las que devuelve cada vista en db/init/01_schema.sql.
const REPORTES = [
  {
    nombre: 'registrados', texto: 'Registrados', vista: 'pacientes_registrados',
    descripcion: 'Todos los pacientes registrados en la clínica.',
    columnas: [['nombre', 'Nombre'], ['numero_telefono', 'Teléfono'], ['correo', 'Correo'], ['direccion', 'Dirección']],
  },
  {
    nombre: 'activos', texto: 'En tratamiento', vista: 'pacientes_activos',
    descripcion: 'Pacientes con un tratamiento en proceso.',
    columnas: [['nombre_paciente', 'Nombre'], ['tratamiento', 'Tratamiento']],
  },
  {
    nombre: 'pendientes', texto: 'Pendientes', vista: 'pacientes_pendientes',
    descripcion: 'Pacientes con un tratamiento que aún no empieza.',
    columnas: [['nombre', 'Nombre'], ['numero_telefono', 'Teléfono'], ['tratamiento', 'Tratamiento']],
  },
  {
    nombre: 'abandonaron', texto: 'Abandonaron', vista: 'pacientes_abandonaron',
    descripcion: 'Pacientes que abandonaron un tratamiento.',
    columnas: [['nombre', 'Nombre'], ['numero_telefono', 'Teléfono'], ['tratamiento', 'Tratamiento']],
  },
];

function Celda({ fila, campo, primera }) {
  const valor = fila[campo];
  if (primera) return <Link to={`/pacientes/${fila.id_paciente}`}>{valor}</Link>;
  if (valor === null || valor === undefined || valor === '') return <span className="secundario">No registrado</span>;
  return campo === 'tratamiento' ? capitalizar(valor) : valor;
}

// Una tabla por reporte. Se monta de nuevo al cambiar de pestaña para no mezclar columnas de otra vista.
function TablaReporte({ reporte }) {
  const { datos, error, cargando, recargar } = useApi(`/vistas/${reporte.nombre}`);
  if (error) return <ErrorApi error={error} alReintentar={recargar} />;
  if (cargando && !datos) return <Cargando />;
  if (datos.length === 0) return <Vacio>No hay pacientes en este reporte.</Vacio>;
  return (
    <div className="reporte-contenido">
      <p className="estado">{datos.length} {datos.length === 1 ? 'registro' : 'registros'}</p>
      <div className="tabla-scroll">
        <table className="tabla">
          <thead>
            <tr>{reporte.columnas.map(([campo, titulo]) => <th key={campo}>{titulo}</th>)}</tr>
          </thead>
          <tbody>
            {datos.map((fila, i) => (
              <tr key={`${fila.id_paciente}-${i}`}>
                {reporte.columnas.map(([campo], j) => (
                  <td key={campo}><Celda fila={fila} campo={campo} primera={j === 0} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Reportes() {
  // Desde Inicio se llega con ?vista=activos (u otra) para abrir esa pestaña
  const { search } = useLocation();
  const pedida = new URLSearchParams(search).get('vista');
  const [actual, setActual] = useState(REPORTES.find((r) => r.nombre === pedida) ?? REPORTES[0]);

  return (
    <>
      <h1>Reportes</h1>
      <div className="pestanas" role="tablist" aria-label="Reportes">
        {REPORTES.map((r) => (
          <button key={r.nombre} type="button" role="tab" aria-selected={r.nombre === actual.nombre}
                  className="pestana" onClick={() => setActual(r)}>
            {r.texto}
          </button>
        ))}
      </div>
      <p className="estado">
        {actual.descripcion} <span className="reporte-vista">Vista <code>{actual.vista}</code></span>
      </p>
      <TablaReporte key={actual.nombre} reporte={actual} />
    </>
  );
}
