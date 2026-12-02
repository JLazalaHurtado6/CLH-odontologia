import { useState } from 'react';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { Cargando, ErrorApi, Vacio } from './Estado.jsx';
import Campo from './Campo.jsx';
import { capitalizar, diasHasta, fecha, hoyISO, plazo } from '../utils/formato.js';

const ETIQUETA = {
  pendiente: 'Pendiente',
  proceso: 'En proceso',
  finalizado: 'Finalizado',
  abandonado: 'Abandonado',
  suspendido: 'Suspendido',
};

const Insignia = ({ estado }) => (
  <span className={`insignia insignia-${estado}`}>{ETIQUETA[estado] ?? estado}</span>
);

function FormularioNuevo({ idPaciente, catalogo, onListo, onCancelar }) {
  const [v, setV] = useState({ id_tratamiento: '', fecha_de_inicio: hoyISO(), estado: 'pendiente', motivo_consulta: '' });
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (e) => setV((x) => ({ ...x, [e.target.name]: e.target.value }));

  const elegido = catalogo.tratamientos.find((t) => String(t.id_tratamiento) === v.id_tratamiento);

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      await api('/tratamientos', {
        metodo: 'POST',
        cuerpo: {
          id_paciente: Number(idPaciente),
          id_tratamiento: Number(v.id_tratamiento),
          fecha_de_inicio: v.fecha_de_inicio,
          estado: v.estado,
          motivo_consulta: v.estado === 'proceso' && v.motivo_consulta.trim() ? v.motivo_consulta.trim() : null,
        },
      });
      await onListo('Tratamiento iniciado.');
    } catch (err) {
      setError(err);
      setGuardando(false);
    }
  }

  return (
    <form className="formulario formulario-plano formulario-nuevo" onSubmit={enviar}>
      <div className="campos">
        <Campo etiqueta="Tratamiento" id="t-tratamiento"
               ayuda={elegido && (elegido.frecuencia_control_dias
                 ? `Control cada ${elegido.frecuencia_control_dias} días.`
                 : 'Sin control periódico.')}>
          <select id="t-tratamiento" name="id_tratamiento" value={v.id_tratamiento} onChange={cambiar} required>
            <option value="" disabled>Elija un tratamiento</option>
            {catalogo.tratamientos.map((t) => (
              <option key={t.id_tratamiento} value={t.id_tratamiento}>{capitalizar(t.tratamiento)}</option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Fecha de inicio" id="t-fecha">
          <input id="t-fecha" name="fecha_de_inicio" type="date" value={v.fecha_de_inicio} onChange={cambiar} required />
        </Campo>
        <Campo etiqueta="Estado inicial" id="t-estado" ancho
               ayuda={v.estado === 'proceso' ? 'Se registrará una consulta de apertura con la fecha de inicio.' : undefined}>
          <select id="t-estado" name="estado" value={v.estado} onChange={cambiar}>
            <option value="pendiente">Pendiente</option>
            <option value="proceso">En proceso</option>
          </select>
        </Campo>
        {v.estado === 'proceso' && (
          <Campo etiqueta="Motivo de la consulta de apertura (opcional)" id="t-motivo" ancho>
            <input id="t-motivo" name="motivo_consulta" value={v.motivo_consulta} onChange={cambiar} maxLength={150} />
          </Campo>
        )}
      </div>
      {error && <p className="estado estado-error" role="alert">{error.message}</p>}
      <div className="acciones">
        <button type="submit" className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Iniciar tratamiento'}</button>
        <button type="button" className="boton boton-secundario" onClick={onCancelar} disabled={guardando}>Cancelar</button>
      </div>
    </form>
  );
}

function Item({ t, onCambio }) {
  const [nuevo, setNuevo] = useState('');
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const opciones = Object.keys(ETIQUETA).filter((e) => e !== t.estado);

  async function cambiar(e) {
    e.preventDefault();
    if (nuevo === 'finalizado'
        && !window.confirm('Un tratamiento finalizado ya no se puede modificar. ¿Desea finalizarlo?')) return;
    setError(null);
    setGuardando(true);
    try {
      await api(`/tratamientos/${t.id_tratamiento_paciente}`, { metodo: 'PATCH', cuerpo: { estado: nuevo } });
      setNuevo('');
      await onCambio(`${capitalizar(t.tratamiento)}: estado cambiado a “${ETIQUETA[nuevo]}”.`);
    } catch (err) {
      setError(err);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <li className="tratamiento">
      <div className="tratamiento-cabecera">
        <h3>{capitalizar(t.tratamiento)}</h3>
        <Insignia estado={t.estado} />
      </div>
      <dl className="datos">
        <div><dt>Odontólogo</dt><dd>{t.odontologo}</dd></div>
        <div><dt>Inicio</dt><dd>{fecha(t.fecha_de_inicio)}</dd></div>
        {t.estado === 'proceso' && (
          <div>
            <dt>Próximo control</dt>
            <dd>
              {t.proximo_control ? (
                <>
                  <span className={diasHasta(t.proximo_control) < 0 ? 'plazo plazo-vencido' : 'plazo'}>
                    {plazo(diasHasta(t.proximo_control))}
                  </span>
                  <span className="secundario">{fecha(t.proximo_control)}</span>
                </>
              ) : <span className="secundario">Sin control periódico</span>}
            </dd>
          </div>
        )}
      </dl>

      {t.estado === 'finalizado' ? (
        <p className="secundario">Tratamiento finalizado: ya no se puede modificar.</p>
      ) : (
        <form className="cambio-estado" onSubmit={cambiar}>
          <Campo etiqueta="Cambiar estado" id={`e-${t.id_tratamiento_paciente}`}>
            <select id={`e-${t.id_tratamiento_paciente}`} value={nuevo} onChange={(e) => setNuevo(e.target.value)} required>
              <option value="" disabled>Elija el nuevo estado</option>
              {opciones.map((e) => <option key={e} value={e}>{ETIQUETA[e]}</option>)}
            </select>
          </Campo>
          <button type="submit" className="boton boton-secundario" disabled={guardando || !nuevo}>
            {guardando ? 'Guardando…' : 'Cambiar'}
          </button>
        </form>
      )}
      {error && <p className="estado estado-error" role="alert">{error.message}</p>}
    </li>
  );
}

export default function Tratamientos({ idPaciente, idOdontologo, catalogo }) {
  const lista = useApi(`/pacientes/${idPaciente}/tratamientos`);
  const [creando, setCreando] = useState(false);
  const [aviso, setAviso] = useState(null);

  const listo = async (mensaje) => {
    setCreando(false);
    setAviso(mensaje);
    lista.recargar();
  };

  return (
    <section className="tarjeta">
      <div className="tarjeta-cabecera">
        <h2>Tratamientos</h2>
        {!creando && (
          <button type="button" className="boton" disabled={!idOdontologo || !catalogo}
                  onClick={() => { setAviso(null); setCreando(true); }}>
            Iniciar tratamiento
          </button>
        )}
      </div>

      {!idOdontologo && (
        <p className="secundario">Asigne un odontólogo al paciente para poder iniciar tratamientos.</p>
      )}
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {creando && catalogo && (
        <FormularioNuevo idPaciente={idPaciente} catalogo={catalogo}
                         onListo={listo} onCancelar={() => setCreando(false)} />
      )}

      {lista.error && <ErrorApi error={lista.error} alReintentar={lista.recargar} />}
      {!lista.error && !lista.datos && <Cargando />}
      {lista.datos && lista.datos.length === 0 && !creando && <Vacio>Este paciente aún no tiene tratamientos.</Vacio>}
      {lista.datos && lista.datos.length > 0 && (
        <ul className="lista-tratamientos">
          {lista.datos.map((t) => <Item key={t.id_tratamiento_paciente} t={t} onCambio={listo} />)}
        </ul>
      )}
    </section>
  );
}
