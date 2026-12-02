import { useEffect, useRef, useState } from 'react';
import VisorOdontograma from '../odontograma/VisorOdontograma.js';

const VISTAS = [
  { valor: 'frontal', texto: 'Frontal', ayuda: 'Las dos arcadas de frente' },
  { valor: 'superior', texto: 'Superior', ayuda: 'Caras oclusales de la arcada superior' },
  { valor: 'inferior', texto: 'Inferior', ayuda: 'Caras oclusales de la arcada inferior' },
];

// Visor 3D. La escena se crea una sola vez; los cambios de datos, vista y selección se le pasan.
// `seleccion` es { numero, cara } o null; `onSeleccionar` recibe el diente y la cara del clic.
export default function Odontograma3D({ estadoActual, temporal, seleccion, onSeleccionar }) {
  const canvasRef = useRef(null);
  const visorRef = useRef(null);
  const ultimo = useRef({ onSeleccionar, seleccion });
  ultimo.current = { onSeleccionar, seleccion };
  const [vista, setVista] = useState('frontal');
  const [apertura, setApertura] = useState(0.9);

  useEffect(() => {
    const visor = new VisorOdontograma(canvasRef.current, {
      alSeleccionar: (s) => ultimo.current.onSeleccionar?.(s),
    });
    visorRef.current = visor;
    return () => {
      visor.destruir();
      visorRef.current = null;
    };
  }, []);

  useEffect(() => {
    const visor = visorRef.current;
    visor.mostrar(estadoActual, temporal);
    const s = ultimo.current.seleccion;   // al recargar los datos se conserva el diente elegido
    if (s) visor.seleccionar(s.numero, s.cara);
  }, [estadoActual, temporal]);

  useEffect(() => { visorRef.current.abrirBoca(apertura); }, [apertura]);

  useEffect(() => {
    if (seleccion) visorRef.current.seleccionar(seleccion.numero, seleccion.cara);
    else visorRef.current.quitarSeleccion();
  }, [seleccion]);

  function cambiarVista(valor) {
    setVista(valor);
    visorRef.current.cambiarVista(valor);   // también si ya estaba elegida: vuelve a encuadrar
  }

  return (
    <div className="odonto-visor">
      <canvas ref={canvasRef} className="odonto-escena" aria-label="Modelo 3D de la boca del paciente" />
      <div className="odonto-vistas" role="group" aria-label="Vista">
        {VISTAS.map((v) => (
          <button key={v.valor} type="button" title={v.ayuda} aria-pressed={vista === v.valor}
                  onClick={() => cambiarVista(v.valor)}>
            {v.texto}
          </button>
        ))}
      </div>
      <label className="odonto-apertura">
        Abrir boca
        <input type="range" min="0" max="3" step="0.05" value={apertura}
               onChange={(e) => setApertura(Number(e.target.value))} />
      </label>
      <p className="odonto-ayuda">Arrastre para girar · rueda para acercar · clic en un diente para ver cada cara</p>
    </div>
  );
}
