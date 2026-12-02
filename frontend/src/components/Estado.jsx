import Icono from './Icono.jsx';

// Mensajes de carga, error y vacío reutilizables en todas las pantallas.
// Mientras carga se muestran líneas de esqueleto; el texto queda para lectores de pantalla.
export function Cargando({ texto = 'Cargando…' }) {
  return (
    <div className="cargando" role="status">
      <span className="solo-lector">{texto}</span>
      <span className="esqueleto" />
      <span className="esqueleto" />
      <span className="esqueleto" />
    </div>
  );
}

export function ErrorApi({ error, alReintentar }) {
  return (
    <div className="estado estado-error" role="alert">
      <Icono nombre="alerta" />
      <div>
        <p>{error.message}</p>
        {alReintentar && (
          <button type="button" className="boton boton-secundario boton-pequeno" onClick={alReintentar}>
            Reintentar
          </button>
        )}
      </div>
    </div>
  );
}

export function Vacio({ children }) {
  return (
    <div className="vacio">
      <Icono nombre="vacio" />
      <p>{children}</p>
    </div>
  );
}
