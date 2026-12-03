import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useSesion } from '../hooks/useSesion.jsx';
import Campo from '../components/Campo.jsx';
import Icono from '../components/Icono.jsx';
import Imagen from '../components/Imagen.jsx';

// Pantalla de inicio de sesión del personal (POST /api/auth/login).
// Después de entrar, vuelve a la página que el usuario intentaba abrir, o al inicio.
export default function Login() {
  const { empleado, iniciarSesion } = useSesion();
  const navegar = useNavigate();
  const { state } = useLocation();
  const destino = state?.desde?.pathname && state.desde.pathname !== '/login' ? state.desde.pathname : '/';

  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [verContrasena, setVerContrasena] = useState(false);
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  if (empleado) return <Navigate to={destino} replace />;

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      await iniciarSesion(correo.trim().toLowerCase(), contrasena);
      navegar(destino, { replace: true });
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      <div className="login-panel">
        <div className="login-formulario">
          <div className="marca">
            <Icono nombre="diente" className="marca-icono" />
            <span>
              <span className="marca-sigla">CLH</span>
              <span className="marca-nombre">Odontología</span>
            </span>
          </div>

          <div>
            <h1>Iniciar sesión</h1>
            <p className="login-ayuda">Ingrese con el correo y la contraseña que le asignaron en la clínica.</p>
          </div>

          <form className="formulario formulario-plano" onSubmit={enviar}>
            <Campo etiqueta="Correo" id="login-correo">
              <input id="login-correo" type="email" autoComplete="username" value={correo}
                     onChange={(e) => setCorreo(e.target.value)} required maxLength={100} autoFocus />
            </Campo>
            <Campo etiqueta="Contraseña" id="login-contrasena">
              <div className="campo-contrasena">
                <input id="login-contrasena" type={verContrasena ? 'text' : 'password'} autoComplete="current-password"
                       value={contrasena} onChange={(e) => setContrasena(e.target.value)} required maxLength={128} />
                <button type="button" className="enlace-boton" onClick={() => setVerContrasena((v) => !v)}
                        aria-pressed={verContrasena}>
                  {verContrasena ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </Campo>

            {error && (
              <div className="estado-error" role="alert">
                <Icono nombre="alerta" />
                <p>{error}</p>
              </div>
            )}

            <button type="submit" className="boton login-boton" disabled={enviando}>
              {enviando ? 'Ingresando…' : 'Ingresar'}
            </button>
          </form>

          <p className="login-nota">¿Olvidó su contraseña? Pídale al encargado del sistema que le asigne una nueva.</p>
        </div>

        <Imagen className="login-imagen" src="/img/consultorio.jpg"
                descripcion="Consultorio luminoso: sillón y equipo con luz natural">
          <strong>Historia clínica, tratamientos y odontograma</strong>
          <span>en un solo lugar para todo el equipo.</span>
        </Imagen>
      </div>
    </div>
  );
}
