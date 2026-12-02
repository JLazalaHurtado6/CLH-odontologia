import { useCallback, useEffect, useRef, useState } from 'react';

const reducirMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Diálogo de confirmación animado (reemplaza window.confirm).
//   const [confirmar, dialogo] = useConfirmacion();
//   if (!(await confirmar({ titulo, mensaje, aceptar: 'Eliminar' }))) return;
//   ...y en el JSX: {dialogo}
export function useConfirmacion() {
  const [pedido, setPedido] = useState(null);
  const confirmar = useCallback((opciones) => new Promise((resolver) => setPedido({ ...opciones, resolver })), []);
  const dialogo = pedido && (
    <Dialogo {...pedido} onResponder={(valor) => { pedido.resolver(valor); setPedido(null); }} />
  );
  return [confirmar, dialogo];
}

function Dialogo({ titulo, mensaje, aceptar = 'Aceptar', onResponder }) {
  const ref = useRef(null);
  const [cerrando, setCerrando] = useState(false);

  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => { if (d.open) d.close(); };
  }, []);

  function cerrar(valor) {
    if (cerrando) return;
    setCerrando(true);
    setTimeout(() => onResponder(valor), reducirMovimiento() ? 0 : 150);   // deja terminar la animación de salida
  }

  return (
    <dialog ref={ref} className={cerrando ? 'dialogo dialogo-cerrando' : 'dialogo'} aria-labelledby="dialogo-titulo"
            onCancel={(e) => { e.preventDefault(); cerrar(false); }}
            onClick={(e) => { if (e.target === e.currentTarget) cerrar(false); }}>
      <h2 id="dialogo-titulo">{titulo}</h2>
      {mensaje && <p>{mensaje}</p>}
      <div className="acciones">
        <button type="button" className="boton boton-secundario" onClick={() => cerrar(false)} autoFocus>Cancelar</button>
        <button type="button" className="boton boton-peligro" onClick={() => cerrar(true)}>{aceptar}</button>
      </div>
    </dialog>
  );
}
