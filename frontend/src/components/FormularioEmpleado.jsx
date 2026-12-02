import { useState } from 'react';
import Campo from './Campo.jsx';

export const CARGOS = { odontologo: 'Odontólogo', recepcion: 'Recepción', administrador: 'Administrador' };

const nulo = (v) => (v && v.trim() ? v.trim() : null);

// Datos de un empleado (POST y PUT /api/empleados). `onGuardar` debe lanzar el error si la API falla.
export default function FormularioEmpleado({ inicial = {}, etiquetaGuardar = 'Guardar', onGuardar, onCancelar }) {
  const [v, setV] = useState({
    nombre: inicial.nombre ?? '',
    numero_telefono: inicial.numero_telefono ?? '',
    correo: inicial.correo ?? '',
    direccion: inicial.direccion ?? '',
    cargo: inicial.cargo ?? 'odontologo',
  });
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (e) => setV((x) => ({ ...x, [e.target.name]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      await onGuardar({
        nombre: v.nombre.trim(),
        numero_telefono: v.numero_telefono.trim(),
        correo: nulo(v.correo),
        direccion: nulo(v.direccion),
        cargo: v.cargo,
      });
    } catch (err) {
      setError(err);
      setGuardando(false);
    }
  }

  return (
    <form className="formulario" onSubmit={enviar}>
      <div className="campos">
        <Campo etiqueta="Nombre completo" id="e-nombre">
          <input id="e-nombre" name="nombre" value={v.nombre} onChange={cambiar} required maxLength={60} />
        </Campo>
        <Campo etiqueta="Cargo" id="e-cargo"
               ayuda={inicial.cargo === 'odontologo' && inicial.pacientes_asignados > 0
                 ? `Tiene ${inicial.pacientes_asignados} pacientes asignados: no puede dejar de ser odontólogo.`
                 : undefined}>
          <select id="e-cargo" name="cargo" value={v.cargo} onChange={cambiar}>
            {Object.entries(CARGOS).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Teléfono" id="e-telefono" ayuda="Solo números, de 7 a 10 dígitos.">
          <input id="e-telefono" name="numero_telefono" value={v.numero_telefono} onChange={cambiar}
                 required inputMode="numeric" pattern="\d{7,10}" title="Solo números, de 7 a 10 dígitos" />
        </Campo>
        <Campo etiqueta="Correo (opcional)" id="e-correo">
          <input id="e-correo" name="correo" type="email" value={v.correo} onChange={cambiar} maxLength={100} />
        </Campo>
        <Campo etiqueta="Dirección (opcional)" id="e-direccion" ancho>
          <input id="e-direccion" name="direccion" value={v.direccion} onChange={cambiar} maxLength={100} />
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
