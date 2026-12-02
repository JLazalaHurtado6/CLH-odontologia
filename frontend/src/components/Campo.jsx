// Etiqueta + control de formulario. `ancho` ocupa toda la fila.
export default function Campo({ etiqueta, id, ayuda, ancho = false, children }) {
  return (
    <div className={ancho ? 'campo campo-ancho' : 'campo'}>
      <label htmlFor={id}>{etiqueta}</label>
      {children}
      {ayuda && <small>{ayuda}</small>}
    </div>
  );
}
