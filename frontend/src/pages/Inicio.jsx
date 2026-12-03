import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { useSesion } from '../hooks/useSesion.jsx';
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

// Qué se puede encontrar en la plataforma (cada tarjeta lleva a su sección).
// Solo se muestran las secciones que el cargo del empleado puede abrir.
const FUNCIONES = [
  { seccion: 'pacientes', ruta: '/pacientes', icono: 'pacientes', titulo: 'Pacientes e historia clínica',
    texto: 'Registro de cada paciente con su historia clínica y el odontólogo que lo atiende.' },
  { seccion: 'pacientes', ruta: '/pacientes', icono: 'diente', titulo: 'Odontograma y periodontograma',
    texto: 'Estado de cada diente y de las encías, que se consulta desde la ficha del paciente.' },
  { seccion: 'catalogo', ruta: '/catalogo', icono: 'catalogo', titulo: 'Tratamientos',
    texto: 'Catálogo de servicios: limpieza, ortodoncia, endodoncia, periodoncia, blanqueamiento, implantes, control general y extracción.' },
  { seccion: 'reportes', ruta: '/reportes', icono: 'reportes', titulo: 'Reportes',
    texto: 'Pacientes registrados, con tratamiento en proceso, pendientes o que abandonaron el tratamiento.' },
  { seccion: 'personal', ruta: '/personal', icono: 'personal', titulo: 'Equipo de la clínica',
    texto: 'Odontólogos, recepción y administración, con sus datos de contacto.' },
];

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

// Cada indicador cuenta las filas de una vista de la base. Si el cargo tiene Reportes,
// el indicador es un enlace a ese reporte; si no, solo muestra el número.
const INDICADORES = [
  { vista: 'registrados', texto: 'Pacientes registrados' },
  { vista: 'activos', texto: 'Tratamientos en proceso' },
  { vista: 'pendientes', texto: 'Tratamientos pendientes' },
  { vista: 'abandonaron', texto: 'Tratamientos abandonados' },
];

function Indicador({ vista, texto, enlace }) {
  const { datos, error } = useApi(`/vistas/${vista}`);
  const contenido = (
    <>
      <span className="indicador-valor">
        {error ? '—' : datos ? datos.length : <span className="esqueleto esqueleto-numero" />}
      </span>
      <span className="indicador-texto">{texto}</span>
    </>
  );
  return enlace
    ? <Link className="indicador" to={`/reportes?vista=${vista}`}>{contenido}</Link>
    : <div className="indicador">{contenido}</div>;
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
  const { puede } = useSesion();
  const verReportes = puede('reportes');
  const Indicadores = verReportes ? 'nav' : 'section';   // sin enlaces no es navegación
  const controles = useApi('/controles?dias=30');
  const hoy = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="inicio-layout">
      <div className="inicio-principal">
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

        <Indicadores className="indicadores" aria-label="Resumen de la clínica">
          {INDICADORES.map((i) => <Indicador key={i.vista} {...i} enlace={verReportes} />)}
        </Indicadores>

        <section>
          <h2>Controles de los próximos 30 días</h2>
          <Controles controles={controles} />
        </section>
      </div>

      <aside className="inicio-info" aria-labelledby="titulo-info">
        <h2 id="titulo-info">Sobre CLH Odontología</h2>
        <p>
          Somos una clínica odontológica que presta servicios de salud oral y acompaña a sus pacientes desde la primera consulta
          hasta el control final. Cada paciente tiene un odontólogo asignado y una historia clínica que se abre al registrarlo,
          y sus tratamientos quedan programados con controles periódicos para que ninguno se pierda.
        </p>
        <h3>Qué puede encontrar aquí</h3>
        <ul className="funciones">
          {FUNCIONES.filter((f) => puede(f.seccion)).map((f) => (
            <li key={f.titulo}>
              <Link className="funcion" to={f.ruta}>
                <Icono nombre={f.icono} />
                <span className="funcion-texto">
                  <strong>{f.titulo}</strong>
                  <span>{f.texto}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <h3>Cómo funciona</h3>
        <ol className="pasos">
          <li><strong>Se registra al paciente</strong>Se le asigna un odontólogo y se abre su historia clínica.</li>
          <li><strong>Se inicia el tratamiento</strong>Cada consulta queda registrada, junto con el odontograma o periodontograma.</li>
          <li><strong>Se hace el seguimiento</strong>La plataforma calcula el próximo control y avisa cuando hay controles vencidos.</li>
        </ol>
      </aside>
    </div>
  );
}
