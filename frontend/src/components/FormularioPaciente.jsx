import { useState } from 'react';
import Campo from './Campo.jsx';

const nulo = (v) => (v && v.trim() ? v.trim() : null);

// Sin `conExtras`: solo datos personales (edición). Con `conExtras`: también odontólogo,
// antecedentes y alergias (registro). `onGuardar` debe lanzar el error si la API falla.
export default function FormularioPaciente({
  inicial = {}, odontologos = [], conExtras = false,
  etiquetaGuardar = 'Guardar', onGuardar, onCancelar,
}) {
  const [v, setV] = useState({
    nombre: inicial.nombre ?? '',
    numero_telefono: inicial.numero_telefono ?? '',
    correo: inicial.correo ?? '',
    direccion: inicial.direccion ?? '',
    id_odontologo: inicial.id_odontologo ?? '',
    antecedentes: inicial.antecedentes ?? '',
    alergias: inicial.alergias ?? '',
  });
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (e) => setV((x) => ({ ...x, [e.target.name]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    const datos = {
      nombre: v.nombre.trim(),
      numero_telefono: v.numero_telefono.trim(),
      correo: nulo(v.correo),
      direccion: nulo(v.direccion),
    };
    if (conExtras) {
      datos.id_odontologo = v.id_odontologo ? Number(v.id_odontologo) : null;
      datos.antecedentes = nulo(v.antecedentes);
      datos.alergias = nulo(v.alergias);
    }
    try {
      await onGuardar(datos);
    } catch (err) {
      setError(err);
      setGuardando(false);
    }
  }

  return (
    <form className="formulario" onSubmit={enviar}>
      <div className="campos">
        <Campo etiqueta="Nombre completo" id="nombre">
          <input id="nombre" name="nombre" value={v.nombre} onChange={cambiar} required maxLength={60} />
        </Campo>
        <Campo etiqueta="Teléfono" id="telefono" ayuda="Solo números, de 7 a 10 dígitos.">
          <input id="telefono" name="numero_telefono" value={v.numero_telefono} onChange={cambiar}
                 required inputMode="numeric" pattern="\d{7,10}" title="Solo números, de 7 a 10 dígitos" />
        </Campo>
        <Campo etiqueta="Correo (opcional)" id="correo">
          <input id="correo" name="correo" type="email" value={v.correo} onChange={cambiar} maxLength={100} />
        </Campo>
        <Campo etiqueta="Dirección (opcional)" id="direccion">
          <input id="direccion" name="direccion" value={v.direccion} onChange={cambiar} maxLength={100} />
        </Campo>

        {conExtras && (
          <>
            <Campo etiqueta="Odontólogo asignado (opcional)" id="odontologo" ancho>
              <select id="odontologo" name="id_odontologo" value={v.id_odontologo} onChange={cambiar}>
                <option value="">Sin asignar</option>
                {odontologos.map((o) => (
                  <option key={o.id_empleado} value={o.id_empleado}>{o.nombre}</option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Antecedentes (opcional)" id="antecedentes" ancho>
              <textarea id="antecedentes" name="antecedentes" value={v.antecedentes} onChange={cambiar} />
            </Campo>
            <Campo etiqueta="Alergias (opcional)" id="alergias" ancho>
              <textarea id="alergias" name="alergias" value={v.alergias} onChange={cambiar} maxLength={255} />
            </Campo>
          </>
        )}
      </div>

      {error && <p className="estado estado-error" role="alert">{error.message}</p>}

      <div className="acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : etiquetaGuardar}
        </button>
        {onCancelar && (
          <button type="button" className="boton boton-secundario" onClick={onCancelar} disabled={guardando}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
