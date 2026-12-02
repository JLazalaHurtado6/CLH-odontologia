import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { Cargando, ErrorApi } from '../components/Estado.jsx';
import Odontograma3D from '../components/Odontograma3D.jsx';
import PanelDiente, { Condicion } from '../components/PanelDiente.jsx';
import FormularioHallazgo from '../components/FormularioHallazgo.jsx';
import { esTemporal } from '../odontograma/anatomia.js';
import { CONDICIONES, EJEMPLO, EJEMPLO_TEMPORAL, condicionesDe } from '../odontograma/condiciones.js';

const SIN_DATOS = { estado_actual: [], registros: [] };

function Leyenda({ conteo }) {
  return (
    <ul className="odonto-leyenda" aria-label="Colores de las condiciones">
      {CONDICIONES.map((c) => (
        <li key={c}>
          <Condicion valor={c} />
          {conteo[c] > 0 && <b>{conteo[c]}</b>}
        </li>
      ))}
    </ul>
  );
}

// Odontograma 3D del paciente: GET /api/pacientes/{id}/odontograma (estado_actual + registros)
export default function PacienteOdontograma() {
  const { id } = useParams();
  const paciente = useApi(`/pacientes/${id}`);
  const odontograma = useApi(`/pacientes/${id}/odontograma`);
  const consultas = useApi(`/pacientes/${id}/consultas`);
  const catalogos = useApi('/catalogos');
  const [denticion, setDenticion] = useState(null);   // null: la de los registros
  const [ejemplo, setEjemplo] = useState(false);
  const [seleccion, setSeleccion] = useState(null);

  const datos = odontograma.datos ?? SIN_DATOS;
  const soloTemporal = datos.estado_actual.length > 0 && datos.estado_actual.every((r) => esTemporal(r.diente));
  const temporal = (denticion ?? (soloTemporal ? 'temporal' : 'permanente')) === 'temporal';

  // Memorizado: el visor solo se reconstruye cuando cambian los datos o la dentición
  const estado = useMemo(() => {
    if (ejemplo) return temporal ? EJEMPLO_TEMPORAL : EJEMPLO;
    return datos.estado_actual.filter((r) => esTemporal(r.diente) === temporal);
  }, [ejemplo, temporal, datos]);
  const registros = ejemplo ? [] : datos.registros;
  const otraDenticion = ejemplo ? 0 : datos.estado_actual.length - estado.length;

  const conteo = useMemo(() => {
    const total = {};
    for (const r of estado) for (const c of condicionesDe(r)) total[c] = (total[c] ?? 0) + 1;
    return total;
  }, [estado]);

  const nombre = paciente.datos?.nombre;
  const titulo = ejemplo
    ? 'Datos de ejemplo con todos los estados'
    : `${nombre ?? `Paciente ${id}`} · ${estado.length} ${estado.length === 1 ? 'diente' : 'dientes'} con registros`;

  return (
    <>
      <p className="migas"><Link to={`/pacientes/${id}`}>← {nombre ?? 'Ficha del paciente'}</Link></p>
      <div className="cabecera-pagina">
        <h1>Odontograma</h1>
        <div className="odonto-controles">
          <label>
            Dentición
            <select value={temporal ? 'temporal' : 'permanente'}
                    onChange={(e) => { setDenticion(e.target.value); setSeleccion(null); }}>
              <option value="permanente">Permanente</option>
              <option value="temporal">Temporal</option>
            </select>
          </label>
          <button type="button" className="boton boton-secundario"
                  onClick={() => { setEjemplo((x) => !x); setSeleccion(null); }}>
            {ejemplo ? 'Volver a los datos del paciente' : 'Ver ejemplo con todos los estados'}
          </button>
        </div>
      </div>

      {ejemplo && (
        <p className="aviso aviso-ejemplo" role="status">Datos de ejemplo con todos los estados: no son de este paciente.</p>
      )}
      {otraDenticion > 0 && (
        <p className="secundario">
          {otraDenticion} {otraDenticion === 1 ? 'diente tiene' : 'dientes tienen'} registros en la dentición{' '}
          {temporal ? 'permanente' : 'temporal'}: cámbiela para verlos.
        </p>
      )}

      {!ejemplo && odontograma.error ? (
        <ErrorApi error={odontograma.error} alReintentar={odontograma.recargar} />
      ) : !ejemplo && !odontograma.datos ? (
        <Cargando texto="Cargando odontograma…" />
      ) : (
        <>
          <div className="odontograma">
            <Odontograma3D estadoActual={estado} temporal={temporal}
                           seleccion={seleccion} onSeleccionar={setSeleccion} />
            <PanelDiente seleccion={seleccion} estadoActual={estado} registros={registros}
                         titulo={titulo} conteo={conteo} onCerrar={() => setSeleccion(null)}>
              {seleccion && !ejemplo && (
                <FormularioHallazgo key={seleccion.numero} idPaciente={id} numero={seleccion.numero} cara={seleccion.cara}
                                    consultas={consultas} catalogos={catalogos}
                                    onRegistrado={() => { odontograma.recargar(); consultas.recargar(); }} />
              )}
            </PanelDiente>
          </div>
          <Leyenda conteo={conteo} />
        </>
      )}
    </>
  );
}
