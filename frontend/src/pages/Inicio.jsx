import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { Cargando, ErrorApi, Vacio } from '../components/Estado.jsx';
import Icono from '../components/Icono.jsx';
import Imagen from '../components/Imagen.jsx';
import { capitalizar, fecha, plazo } from '../utils/formato.js';

function saludo() {
  const hora = new Date().getHours();
  if (hora < 12) return 'Buenos días';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Resumen del día a partir de los controles (GET /api/controles?dias=30)
function Resumen({ controles }) {
  if (controles.error) return <p className="hero-resumen">No se pudieron cargar los controles de hoy.</p>;
  if (!controles.datos) return <p className="hero-resumen">Revisando los controles de los próximos días…</p>;
  const vencidos = controles.datos.filter((c) => c.vencido).length;
  const semana = controles.datos.filter((c) => !c.vencido && c.dias_restantes <= 7).length;
  if (vencidos === 0 && semana === 0) {
    return <p className="hero-resumen">No hay controles vencidos ni programados para esta semana.</p>;
  }
  return (
    <p className="hero-resumen">
      Hay{' '}
      {vencidos > 0 && <strong className="resumen-vencidos">{plural(vencidos, 'control vencido', 'controles vencidos')}</strong>}
      {vencidos > 0 && semana > 0 && ' y '}
      {semana > 0 && <strong>{plural(semana, 'control', 'controles')} en los próximos 7 días</strong>}
      .
    </p>
  );
}

// Cada indicador cuenta las filas de una vista de la base y abre su reporte
const INDICADORES = [
  { vista: 'registrados', texto: 'Pacientes registrados' },
  { vista: 'activos', texto: 'Tratamientos en proceso' },
  { vista: 'pendientes', texto: 'Tratamientos pendientes' },
  { vista: 'abandonaron', texto: 'Tratamientos abandonados' },
];

function Indicador({ vista, texto }) {
  const { datos, error } = useApi(`/vistas/${vista}`);
  return (
    <Link className="indicador" to={`/reportes?vista=${vista}`}>
      <span className="indicador-valor">
        {error ? '—' : datos ? datos.length : <span className="esqueleto esqueleto-numero" />}
      </span>
      <span className="indicador-texto">{texto}</span>
    </Link>
  );
}

function Controles({ controles }) {
  const { datos, error, cargando, recargar } = controles;
  if (error) return <ErrorApi error={error} alReintentar={recargar} />;
  if (cargando && !datos) return <Cargando />;
  if (datos.length === 0) return <Vacio>No hay controles vencidos ni próximos en 30 días.</Vacio>;

  return (
    <div className="tabla-scroll">
      <table className="tabla">
        <thead>
          <tr>
            <th>Paciente</th>
            <th>Tratamiento</th>
            <th>Odontólogo</th>
            <th>Control</th>
            <th>Teléfono</th>
          </tr>
        </thead>
        <tbody>
          {datos.map((c) => (
            <tr key={c.id_tratamiento_paciente} className={c.vencido ? 'fila-vencida' : undefined}>
              <td><Link to={`/pacientes/${c.id_paciente}`}>{c.paciente}</Link></td>
              <td>{capitalizar(c.tratamiento)}</td>
              <td>{c.odontologo}</td>
              <td>
                <span className={c.vencido ? 'plazo plazo-vencido' : 'plazo'}>{plazo(c.dias_restantes)}</span>
                <span className="secundario">{fecha(c.proximo_control)}</span>
              </td>
              <td>{c.numero_telefono}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Inicio() {
  const controles = useApi('/controles?dias=30');
  const hoy = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <section className="inicio-hero">
        <div className="hero-texto">
          <p className="hero-fecha"><Icono nombre="calendario" />{capitalizar(hoy)}</p>
          <h1 className="hero-titulo">{saludo()}</h1>
          <Resumen controles={controles} />
          <div className="hero-acciones">
            <Link to="/pacientes/nuevo" className="boton"><Icono nombre="mas" />Registrar paciente</Link>
            <Link to="/pacientes" className="boton boton-secundario"><Icono nombre="buscar" />Buscar paciente</Link>
          </div>
        </div>
        <Imagen className="hero-imagen" src="/img/consultorio.jpg"
                descripcion="Foto del consultorio: sillón y equipo con luz natural, sin pacientes reconocibles" />
      </section>

      <nav className="indicadores" aria-label="Resumen de la clínica">
        {INDICADORES.map((i) => <Indicador key={i.vista} {...i} />)}
      </nav>

      <section>
        <h2>Controles de los próximos 30 días</h2>
        <Controles controles={controles} />
      </section>
    </>
  );
}
