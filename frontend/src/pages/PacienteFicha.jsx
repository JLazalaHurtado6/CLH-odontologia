import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { Cargando, ErrorApi } from '../components/Estado.jsx';
import Campo from '../components/Campo.jsx';
import FormularioPaciente from '../components/FormularioPaciente.jsx';
import Tratamientos from '../components/Tratamientos.jsx';
import Consultas from '../components/Consultas.jsx';
import { fecha } from '../utils/formato.js';

const NoRegistrado = () => <span className="secundario">No registrado</span>;

function Dato({ etiqueta, valor }) {
  return (
    <div>
      <dt>{etiqueta}</dt>
      <dd>{valor || <NoRegistrado />}</dd>
    </div>
  );
}

function Tarjeta({ titulo, editando, alEditar, children }) {
  return (
    <section className="tarjeta">
      <div className="tarjeta-cabecera">
        <h2>{titulo}</h2>
        {!editando && (
          <button type="button" className="boton boton-secundario" onClick={alEditar}>Editar</button>
        )}
      </div>
      {children}
    </section>
  );
}

function FormularioHistoria({ inicial, onGuardar, onCancelar }) {
  const [antecedentes, setAntecedentes] = useState(inicial.antecedentes ?? '');
  const [alergias, setAlergias] = useState(inicial.alergias ?? '');
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      await onGuardar({ antecedentes: antecedentes.trim() || null, alergias: alergias.trim() || null });
    } catch (err) {
      setError(err);
      setGuardando(false);
    }
  }

  return (
    <form className="formulario formulario-plano" onSubmit={enviar}>
      <Campo etiqueta="Antecedentes" id="h-antecedentes">
        <textarea id="h-antecedentes" value={antecedentes} onChange={(e) => setAntecedentes(e.target.value)} />
      </Campo>
      <Campo etiqueta="Alergias" id="h-alergias">
        <textarea id="h-alergias" value={alergias} maxLength={255} onChange={(e) => setAlergias(e.target.value)} />
      </Campo>
      {error && <p className="estado estado-error" role="alert">{error.message}</p>}
      <div className="acciones">
        <button type="submit" className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar historia'}</button>
        <button type="button" className="boton boton-secundario" onClick={onCancelar} disabled={guardando}>Cancelar</button>
      </div>
    </form>
  );
}

function FormularioOdontologo({ actual, odontologos, onGuardar, onQuitar, onCancelar }) {
  const [id, setId] = useState(actual ?? '');
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  async function ejecutar(accion) {
    setError(null);
    setGuardando(true);
    try {
      await accion();
    } catch (err) {
      setError(err);
      setGuardando(false);
    }
  }

  return (
    <form className="formulario formulario-plano"
          onSubmit={(e) => { e.preventDefault(); ejecutar(() => onGuardar(Number(id))); }}>
      <Campo etiqueta="Odontólogo" id="a-odontologo">
        <select id="a-odontologo" value={id} onChange={(e) => setId(e.target.value)} required>
          <option value="" disabled>Elija un odontólogo</option>
          {odontologos.map((o) => <option key={o.id_empleado} value={o.id_empleado}>{o.nombre}</option>)}
        </select>
      </Campo>
      {error && <p className="estado estado-error" role="alert">{error.message}</p>}
      <div className="acciones">
        <button type="submit" className="boton" disabled={guardando || !id}>{guardando ? 'Guardando…' : 'Asignar'}</button>
        {actual && (
          <button type="button" className="boton boton-peligro" disabled={guardando}
                  onClick={() => ejecutar(onQuitar)}>Quitar asignación</button>
        )}
        <button type="button" className="boton boton-secundario" onClick={onCancelar} disabled={guardando}>Cancelar</button>
      </div>
    </form>
  );
}

export default function PacienteFicha() {
  const { id } = useParams();
  const { state } = useLocation();
  const paciente = useApi(`/pacientes/${id}`);
  const catalogos = useApi('/catalogos');
  const tratamientos = useApi(`/pacientes/${id}/tratamientos`);
  const consultas = useApi(`/pacientes/${id}/consultas`);
  // Iniciar un tratamiento en proceso crea una consulta, y una consulta cambia el próximo control.
  const actualizar = () => { tratamientos.recargar(); consultas.recargar(); };
  const [editando, setEditando] = useState(null); // 'datos' | 'odontologo' | 'historia' | null
  const [aviso, setAviso] = useState(state?.creado ? 'Paciente registrado.' : null);

  const p = paciente.datos;
  const ruta = `/pacientes/${id}`;

  // Cada guardado: llama a la API, cierra el formulario, avisa y recarga la ficha.
  const guardar = (sufijo, metodo, cuerpo, mensaje) => async () => {
    await api(ruta + sufijo, { metodo, cuerpo });
    setEditando(null);
    setAviso(mensaje);
    paciente.recargar();
  };

  if (paciente.error) {
    return (
      <>
        <p className="migas"><Link to="/pacientes">← Pacientes</Link></p>
        <ErrorApi error={paciente.error} alReintentar={paciente.recargar} />
      </>
    );
  }
  if (!p) return <Cargando />;

  const odontologos = catalogos.datos?.odontologos ?? [];

  return (
    <>
      <p className="migas"><Link to="/pacientes">← Pacientes</Link></p>
      <h1>{p.nombre}</h1>
      {aviso && <p className="aviso" role="status">{aviso}</p>}

      <Tarjeta titulo="Datos personales" editando={editando === 'datos'}
               alEditar={() => { setAviso(null); setEditando('datos'); }}>
        {editando === 'datos' ? (
          <FormularioPaciente
            inicial={p}
            etiquetaGuardar="Guardar datos"
            onCancelar={() => setEditando(null)}
            onGuardar={(d) => guardar('', 'PUT', d, 'Datos actualizados.')()}
          />
        ) : (
          <dl className="datos">
            <Dato etiqueta="Teléfono" valor={p.numero_telefono} />
            <Dato etiqueta="Correo" valor={p.correo} />
            <Dato etiqueta="Dirección" valor={p.direccion} />
          </dl>
        )}
      </Tarjeta>

      <Tarjeta titulo="Odontólogo asignado" editando={editando === 'odontologo'}
               alEditar={() => { setAviso(null); setEditando('odontologo'); }}>
        {editando === 'odontologo' ? (
          <FormularioOdontologo
            actual={p.id_odontologo}
            odontologos={odontologos}
            onCancelar={() => setEditando(null)}
            onGuardar={(idOd) => guardar('/asignacion', 'PUT', { id_odontologo: idOd }, 'Odontólogo asignado.')()}
            onQuitar={guardar('/asignacion', 'DELETE', undefined, 'Asignación eliminada.')}
          />
        ) : (
          <p className="valor">{p.odontologo || <span className="secundario">Sin asignar</span>}</p>
        )}
      </Tarjeta>

      <Tarjeta titulo="Historia clínica" editando={editando === 'historia'}
               alEditar={() => { setAviso(null); setEditando('historia'); }}>
        {editando === 'historia' ? (
          <FormularioHistoria
            inicial={p}
            onCancelar={() => setEditando(null)}
            onGuardar={(d) => guardar('/historia', 'PUT', d, 'Historia clínica actualizada.')()}
          />
        ) : (
          <>
            {p.fecha_apertura && <p className="secundario">Abierta el {fecha(p.fecha_apertura)}</p>}
            {p.alergias && (
              <p className="alerta-clinica"><strong>Alergias:</strong> {p.alergias}</p>
            )}
            <dl className="datos">
              <Dato etiqueta="Antecedentes" valor={p.antecedentes} />
              {!p.alergias && <Dato etiqueta="Alergias" valor={null} />}
            </dl>
          </>
        )}
      </Tarjeta>

      <section className="tarjeta">
        <div className="tarjeta-cabecera">
          <h2>Odontograma</h2>
          <Link className="boton" to={`/pacientes/${id}/odontograma`}>Ver odontograma 3D</Link>
        </div>
        <p className="secundario">Modelo 3D de la boca con el estado de cada diente y de cada cara.</p>
      </section>

      <Tratamientos idPaciente={id} idOdontologo={p.id_odontologo} catalogo={catalogos.datos}
                    lista={tratamientos} alActualizar={actualizar} />

      <Consultas idPaciente={id} idOdontologo={p.id_odontologo}
                 lista={consultas} tratamientos={tratamientos.datos} alActualizar={actualizar} />
    </>
  );
}
