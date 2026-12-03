import { useState } from 'react';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { Cargando, ErrorApi, Vacio } from '../components/Estado.jsx';
import Campo from '../components/Campo.jsx';
import { capitalizar } from '../utils/formato.js';
import { useConfirmacion } from '../components/Confirmacion.jsx';
import Icono from '../components/Icono.jsx';
import Imagen from '../components/Imagen.jsx';

// Foto de cada tratamiento: frontend/public/img/tratamientos/<nombre-sin-tildes>.jpg
const slug = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '-');
const FOTOS = {
  limpieza: 'Higiene dental: cepillo profesional o ultrasonido sobre dientes limpios',
  ortodoncia: 'Brackets o alineadores transparentes en primer plano',
  endodoncia: 'Radiografía periapical o instrumental de endodoncia ordenado',
  periodoncia: 'Encías sanas y sonda periodontal',
  blanqueamiento: 'Sonrisa luminosa junto a una guía de colores dental',
  'implante-dental': 'Modelo de implante con su corona',
  'control-general': 'Revisión con espejo dental en un consultorio luminoso',
  extraccion: 'Instrumental quirúrgico estéril sobre bandeja',
};

// Punto de cada foto que debe quedar a la vista al recortarla a 16:10 (object-position).
// Las fotos verticales se recortan por arriba y abajo, así que se indica dónde está lo importante.
const ENFOQUE = {
  limpieza: '50% 60%',
  ortodoncia: '50% 12%',
  endodoncia: '50% 58%',
  periodoncia: '50% 50%',
  blanqueamiento: '30% 27%',
  'implante-dental': '50% 50%',
  'control-general': '50% 40%',
  extraccion: '60% 75%',
};

// Tipo de tratamiento del catálogo (POST y PUT /api/catalogos/tratamientos)
function FormularioTratamiento({ inicial = {}, etiquetaGuardar, onGuardar, onCancelar }) {
  const [tratamiento, setTratamiento] = useState(inicial.tratamiento ?? '');
  const [frecuencia, setFrecuencia] = useState(inicial.frecuencia_control_dias ?? '');
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      await onGuardar({
        tratamiento: tratamiento.trim(),
        frecuencia_control_dias: frecuencia === '' ? null : Number(frecuencia),
      });
    } catch (err) {
      setError(err);
      setGuardando(false);
    }
  }

  return (
    <form className="formulario" onSubmit={enviar}>
      <div className="campos">
        <Campo etiqueta="Tratamiento" id="c-tratamiento" ayuda="Se guarda en minúsculas.">
          <input id="c-tratamiento" value={tratamiento} onChange={(e) => setTratamiento(e.target.value)} required maxLength={50} />
        </Campo>
        <Campo etiqueta="Control cada (días)" id="c-frecuencia" ayuda="Déjelo vacío si no requiere controles periódicos.">
          <input id="c-frecuencia" type="number" min="1" step="1" value={frecuencia} onChange={(e) => setFrecuencia(e.target.value)} />
        </Campo>
      </div>
      {error && <p className="estado estado-error" role="alert">{error.message}</p>}
      <div className="acciones">
        <button type="submit" className="boton" disabled={guardando}>{guardando ? 'Guardando…' : etiquetaGuardar}</button>
        <button type="button" className="boton boton-secundario" onClick={onCancelar} disabled={guardando}>Cancelar</button>
      </div>
    </form>
  );
}

// Catálogo de tratamientos: GET, POST, PUT y DELETE /api/catalogos/tratamientos
export default function Catalogo() {
  const { datos, error, cargando, recargar } = useApi('/catalogos/tratamientos');
  const [editando, setEditando] = useState(null);   // null | 'nuevo' | tratamiento
  const [aviso, setAviso] = useState(null);
  const [errorAccion, setErrorAccion] = useState(null);
  const [confirmar, dialogo] = useConfirmacion();

  const abrir = (valor) => { setAviso(null); setErrorAccion(null); setEditando(valor); };

  async function guardar(cuerpo) {
    if (editando === 'nuevo') await api('/catalogos/tratamientos', { metodo: 'POST', cuerpo });
    else await api(`/catalogos/tratamientos/${editando.id_tratamiento}`, { metodo: 'PUT', cuerpo });
    setAviso(editando === 'nuevo' ? 'Tratamiento agregado al catálogo.' : 'Tratamiento actualizado.');
    setEditando(null);
    recargar();
  }

  async function eliminar(t) {
    const nombre = capitalizar(t.tratamiento);
    const si = await confirmar({ titulo: `¿Eliminar "${nombre}" del catálogo?`, mensaje: 'Solo se puede eliminar si ningún paciente lo tiene.', aceptar: 'Eliminar' });
    if (!si) return;
    setAviso(null);
    setErrorAccion(null);
    try {
      await api(`/catalogos/tratamientos/${t.id_tratamiento}`, { metodo: 'DELETE' });
      if (editando?.id_tratamiento === t.id_tratamiento) setEditando(null);
      setAviso(`"${nombre}" se eliminó del catálogo.`);
      recargar();
    } catch (err) {
      setErrorAccion(err.status === 409
        ? new Error(`No se puede eliminar "${nombre}": hay pacientes con ese tratamiento.`)
        : err);
    }
  }

  return (
    <>
      <div className="cabecera-pagina">
        <h1>Catálogo de tratamientos</h1>
        {!editando && <button type="button" className="boton" onClick={() => abrir('nuevo')}><Icono nombre="mas" />Agregar tratamiento</button>}
      </div>

      {aviso && <p className="aviso" role="status"><Icono nombre="listo" />{aviso}</p>}
      {errorAccion && <p className="estado estado-error" role="alert">{errorAccion.message}</p>}

      {editando && (
        <section className="seccion-formulario">
          <h2>{editando === 'nuevo' ? 'Agregar tratamiento' : `Editar ${capitalizar(editando.tratamiento)}`}</h2>
          <FormularioTratamiento key={editando === 'nuevo' ? 'nuevo' : editando.id_tratamiento}
                                 inicial={editando === 'nuevo' ? {} : editando}
                                 etiquetaGuardar={editando === 'nuevo' ? 'Agregar' : 'Guardar cambios'}
                                 onGuardar={guardar} onCancelar={() => setEditando(null)} />
        </section>
      )}

      {error && <ErrorApi error={error} alReintentar={recargar} />}
      {!error && cargando && !datos && <Cargando />}
      {!error && datos && datos.length === 0 && <Vacio>El catálogo está vacío.</Vacio>}
      {!error && datos && datos.length > 0 && (
        <ul className="catalogo">
          {datos.map((t) => {
            const archivo = slug(t.tratamiento);
            return (
              <li key={t.id_tratamiento} className="servicio">
                <Imagen src={`/img/tratamientos/${archivo}.jpg`} enfoque={ENFOQUE[archivo]}
                        descripcion={FOTOS[archivo] ?? `Foto representativa de ${t.tratamiento}`} />
                <div className="servicio-cuerpo">
                  <h2>{capitalizar(t.tratamiento)}</h2>
                  <p className="secundario">
                    {t.frecuencia_control_dias ? `Control cada ${t.frecuencia_control_dias} días` : 'Sin control periódico'}
                  </p>
                  <div className="acciones-fila">
                    <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => abrir(t)}>Editar</button>
                    <button type="button" className="boton boton-peligro boton-pequeno" onClick={() => eliminar(t)}>Eliminar</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {dialogo}
    </>
  );
}
