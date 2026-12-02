import { useApi } from '../hooks/useApi.js';
import { Cargando, ErrorApi, Vacio } from '../components/Estado.jsx';

const fecha = (iso) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });

function plazo(dias) {
  if (dias < 0) return `Vencido hace ${-dias} ${dias === -1 ? 'día' : 'días'}`;
  if (dias === 0) return 'Es hoy';
  return `En ${dias} ${dias === 1 ? 'día' : 'días'}`;
}

function Conexion() {
  const { datos, error, cargando, recargar } = useApi('/salud');
  if (cargando) return <Cargando texto="Comprobando la conexión…" />;
  if (error) return <ErrorApi error={error} alReintentar={recargar} />;
  return (
    <p className="conexion">
      <span className="punto" aria-hidden="true" />
      Conectado a la base <strong>{datos.base}</strong> · MySQL {datos.version}
    </p>
  );
}

function Controles() {
  const { datos, error, cargando, recargar } = useApi('/controles?dias=30');
  if (cargando) return <Cargando />;
  if (error) return <ErrorApi error={error} alReintentar={recargar} />;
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
            <tr key={c.id_tratamiento_paciente}>
              <td>{c.paciente}</td>
              <td>{c.tratamiento}</td>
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
  return (
    <>
      <h1>Inicio</h1>
      <Conexion />
      <section>
        <h2>Controles de los próximos 30 días</h2>
        <Controles />
      </section>
    </>
  );
}
