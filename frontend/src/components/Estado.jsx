// Mensajes de carga, error y vacío reutilizables en todas las pantallas.
export function Cargando({ texto = 'Cargando…' }) {
  return <p className="estado" role="status">{texto}</p>;
}

export function ErrorApi({ error, alReintentar }) {
  return (
    <div className="estado estado-error" role="alert">
      <p>{error.message}</p>
      {alReintentar && (
        <button type="button" className="boton" onClick={alReintentar}>
          Reintentar
        </button>
      )}
    </div>
  );
}

export function Vacio({ children }) {
  return <p className="estado">{children}</p>;
}
