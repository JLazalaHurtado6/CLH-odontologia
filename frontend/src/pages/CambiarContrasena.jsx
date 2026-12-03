import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import Campo from '../components/Campo.jsx';
import Icono from '../components/Icono.jsx';
import { useSesion } from '../hooks/useSesion.jsx';
import { seccionesDe } from '../utils/permisos.js';

const VACIO = { actual: '', nueva: '', confirmacion: '' };

// Cambio de la contraseña propia (PUT /api/auth/contrasena). La API pide la contraseña actual.
export default function CambiarContrasena() {
  const { empleado } = useSesion();
  const inicial = seccionesDe(empleado?.cargo)[0];   // la primera pantalla del cargo, para las migas
  const [v, setV] = useState(VACIO);
  const [error, setError] = useState(null);
  const [listo, setListo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (e) => {
    setListo(false);
    setV((x) => ({ ...x, [e.target.name]: e.target.value }));
  };

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    if (v.nueva.length < 8) return setError('La contraseña nueva debe tener al menos 8 caracteres.');
    if (v.nueva !== v.confirmacion) return setError('La confirmación no coincide con la contraseña nueva.');
    setGuardando(true);
    try {
      await api('/auth/contrasena', {
        metodo: 'PUT',
        cuerpo: { contrasena_actual: v.actual, contrasena_nueva: v.nueva },
      });
      setV(VACIO);
      setListo(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <p className="migas">{inicial && <><Link to={inicial.ruta}>{inicial.texto}</Link> / </>}Cambiar contraseña</p>
      <div className="cabecera-pagina">
        <h1>Cambiar contraseña</h1>
      </div>

      {listo && (
        <p className="aviso" role="status"><Icono nombre="listo" />La contraseña se cambió. Úsela la próxima vez que inicie sesión.</p>
      )}

      <form className="formulario formulario-contrasena" onSubmit={enviar}>
        <Campo etiqueta="Contraseña actual" id="c-actual">
          <input id="c-actual" name="actual" type="password" autoComplete="current-password"
                 value={v.actual} onChange={cambiar} required maxLength={128} />
        </Campo>
        <Campo etiqueta="Contraseña nueva" id="c-nueva" ayuda="Mínimo 8 caracteres, distinta de la actual.">
          <input id="c-nueva" name="nueva" type="password" autoComplete="new-password"
                 value={v.nueva} onChange={cambiar} required minLength={8} maxLength={128} />
        </Campo>
        <Campo etiqueta="Confirmar contraseña nueva" id="c-confirmacion">
          <input id="c-confirmacion" name="confirmacion" type="password" autoComplete="new-password"
                 value={v.confirmacion} onChange={cambiar} required minLength={8} maxLength={128} />
        </Campo>

        {error && (
          <div className="estado-error" role="alert">
            <Icono nombre="alerta" />
            <p>{error}</p>
          </div>
        )}

        <div className="acciones">
          <button type="submit" className="boton" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Cambiar contraseña'}
          </button>
        </div>
      </form>
    </>
  );
}
