import { useState } from 'react';
import { api } from '../api/client.js';
import { Cargando, ErrorApi, Vacio } from './Estado.jsx';
import Campo from './Campo.jsx';
import Periodontograma from './Periodontograma.jsx';
import { capitalizar, fecha, hoyISO } from '../utils/formato.js';

const VISIBLES = 5;

function FormularioConsulta({ idPaciente, tratamientos, onListo, onCancelar }) {
  const [v, setV] = useState({ fecha: hoyISO(), motivo: '', id_tratamiento_paciente: '' });
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (e) => setV((x) => ({ ...x, [e.target.name]: e.target.value }));

  // Solo los tratamientos en proceso admiten consultas.
  const enProceso = (tratamientos ?? []).filter((t) => t.estado === 'proceso');
  const elegido = enProceso.find((t) => String(t.id_tratamiento_paciente) === v.id_tratamiento_paciente);

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      await api('/consultas', {
        metodo: 'POST',
        cuerpo: {
          id_paciente: Number(idPaciente),
          motivo: v.motivo.trim(),
          fecha: v.fecha,
          id_tratamiento_paciente: v.id_tratamiento_paciente ? Number(v.id_tratamiento_paciente) : null,
        },
      });
      await onListo('Consulta registrada.');
    } catch (err) {
      setError(err);
      setGuardando(false);
    }
  }

  return (
    <form className="formulario formulario-plano formulario-nuevo" onSubmit={enviar}>
      <div className="campos">
        <Campo etiqueta="Fecha" id="c-fecha"
               ayuda={elegido ? `No puede ser anterior al inicio del tratamiento (${fecha(elegido.fecha_de_inicio)}).` : undefined}>
          <input id="c-fecha" name="fecha" type="date" value={v.fecha} onChange={cambiar} required
                 max={hoyISO()} min={elegido?.fecha_de_inicio} />
        </Campo>
        <Campo etiqueta="Tratamiento" id="c-tratamiento">
          <select id="c-tratamiento" name="id_tratamiento_paciente" value={v.id_tratamiento_paciente} onChange={cambiar}>
            <option value="">Consulta general (sin tratamiento)</option>
            {enProceso.map((t) => (
              <option key={t.id_tratamiento_paciente} value={t.id_tratamiento_paciente}>
                {capitalizar(t.tratamiento)}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Motivo de la consulta" id="c-motivo" ancho
               ayuda="Una vez registrada, la consulta no se puede editar ni eliminar.">
          <input id="c-motivo" name="motivo" value={v.motivo} onChange={cambiar} required maxLength={150} />
        </Campo>
      </div>
      {error && <p className="estado estado-error" role="alert">{error.message}</p>}
      <div className="acciones">
        <button type="submit" className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Registrar consulta'}</button>
        <button type="button" className="boton boton-secundario" onClick={onCancelar} disabled={guardando}>Cancelar</button>
      </div>
    </form>
  );
}

function Item({ c, onCambio }) {
  const [verPerio, setVerPerio] = useState(false);
  const detalles = [];
  if (c.registros_odontograma > 0) {
    detalles.push(`Odontograma: ${c.registros_odontograma} ${c.registros_odontograma === 1 ? 'registro' : 'registros'}`);
  }
  if (c.sextantes_periodontograma > 0) {
    detalles.push(`Periodontograma: ${c.sextantes_periodontograma} ${c.sextantes_periodontograma === 1 ? 'sextante' : 'sextantes'}`);
  }

  return (
    <li className="consulta">
      <span className="consulta-fecha">{fecha(c.fecha)}</span>
      <div>
        <p className="consulta-motivo">
          {c.motivo}
          {c.tratamiento && <> <span className="insignia insignia-neutra">{capitalizar(c.tratamiento)}</span></>}
        </p>
        <div className="consulta-detalle">
          <span>{c.odontologo}</span>
          {detalles.map((d) => <span key={d}>{d}</span>)}
          <button type="button" className="enlace-boton" aria-expanded={verPerio} onClick={() => setVerPerio((x) => !x)}>
            {verPerio ? 'Ocultar periodontograma' : c.sextantes_periodontograma > 0 ? 'Ver periodontograma' : 'Registrar periodontograma'}
          </button>
        </div>
        {verPerio && <Periodontograma idConsulta={c.id_consulta} onCambio={onCambio} />}
      </div>
    </li>
  );
}

export default function Consultas({ idPaciente, idOdontologo, lista, tratamientos, alActualizar }) {
  const [creando, setCreando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const [verTodas, setVerTodas] = useState(false);

  const listo = async (mensaje) => {
    setCreando(false);
    setAviso(mensaje);
    alActualizar();
  };

  const datos = lista.datos;
  const mostradas = datos && !verTodas ? datos.slice(0, VISIBLES) : datos;

  return (
    <section className="tarjeta">
      <div className="tarjeta-cabecera">
        <h2>Consultas</h2>
        {!creando && (
          <button type="button" className="boton" disabled={!idOdontologo}
                  onClick={() => { setAviso(null); setCreando(true); }}>
            Registrar consulta
          </button>
        )}
      </div>

      {!idOdontologo && (
        <p className="secundario">Asigne un odontólogo al paciente para poder registrar consultas.</p>
      )}
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {creando && (
        <FormularioConsulta idPaciente={idPaciente} tratamientos={tratamientos}
                            onListo={listo} onCancelar={() => setCreando(false)} />
      )}

      {lista.error && <ErrorApi error={lista.error} alReintentar={lista.recargar} />}
      {!lista.error && !datos && <Cargando />}
      {datos && datos.length === 0 && !creando && <Vacio>Este paciente aún no tiene consultas.</Vacio>}
      {mostradas && mostradas.length > 0 && (
        <>
          <ul className="lista-consultas">
            {mostradas.map((c) => <Item key={c.id_consulta} c={c} onCambio={lista.recargar} />)}
          </ul>
          {datos.length > VISIBLES && (
            <button type="button" className="boton boton-secundario" onClick={() => setVerTodas((x) => !x)}>
              {verTodas ? 'Ver solo las más recientes' : `Ver todas (${datos.length})`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
