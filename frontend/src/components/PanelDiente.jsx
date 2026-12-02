import { CARAS, datosDiente, nombreCara, nombreDiente } from '../odontograma/anatomia.js';
import {
  DESCRIPCION, anulaSuperficies, colorCondicion, condicionesDe, etiquetaCondicion,
} from '../odontograma/condiciones.js';
import { capitalizar, fecha } from '../utils/formato.js';

// Nombre de la condición con su punto de color (el mismo de la leyenda y del modelo 3D)
export function Condicion({ valor }) {
  return <span className="pildora" style={{ '--c': colorCondicion(valor) }}>{etiquetaCondicion(valor)}</span>;
}

function Resumen({ titulo, conteo }) {
  const filas = Object.entries(conteo).sort((a, b) => b[1] - a[1]);
  return (
    <section className="odonto-panel" aria-live="polite">
      <h2>Resumen</h2>
      <p className="odonto-suave">{titulo}</p>
      <h3>Hallazgos</h3>
      {filas.length > 0 ? (
        <ul className="odonto-lista">
          {filas.map(([c, n]) => (
            <li key={c}><Condicion valor={c} /><span className="odonto-suave">en {n} {n === 1 ? 'diente' : 'dientes'}</span></li>
          ))}
        </ul>
      ) : (
        <p className="odonto-suave">Sin hallazgos registrados en esta dentición.</p>
      )}
      <h3>Cómo usarlo</h3>
      <p className="odonto-suave">
        Haga clic en un diente para ver el estado de cada cara, su historial y qué representa el modelo.
        Las vistas Superior e Inferior muestran las caras oclusales.
      </p>
    </section>
  );
}

// Panel lateral: resumen del paciente o detalle del diente elegido en el visor.
// `children` (opcional) es el formulario para registrar un hallazgo en ese diente.
export default function PanelDiente({ seleccion, estadoActual, registros, titulo, conteo, onCerrar, children }) {
  if (!seleccion) return <Resumen titulo={titulo} conteo={conteo} />;

  const m = datosDiente(seleccion.numero);
  const registro = estadoActual.find((r) => r.diente === m.numero) ?? null;
  const completo = registro?.completo ?? null;
  const superficie = (c) => (!anulaSuperficies(completo) && registro?.superficies?.[c]) || null;
  const condicionCara = seleccion.cara === 'raiz' ? completo : superficie(seleccion.cara) ?? completo;
  const condiciones = condicionesDe(registro);
  const historial = registros.filter((r) => r.diente === m.numero);

  // Un clic en la raíz (o el implante) resalta la fila del diente completo
  const activa = (clave) => seleccion.cara === clave || (seleccion.cara === 'raiz' && clave === 'completo');
  const filas = [['completo', 'Diente completo', completo]]
    .concat(CARAS.map((c) => [c, capitalizar(nombreCara(c, m)), superficie(c)]));

  return (
    <section className="odonto-panel" aria-live="polite">
      <h2>Diente {m.numero}</h2>
      <p className="odonto-suave">{nombreDiente(m)}</p>
      <p>
        {seleccion.cara === 'raiz' ? 'Raíz' : `Cara ${nombreCara(seleccion.cara, m)}`}:{' '}
        {condicionCara ? <Condicion valor={condicionCara} /> : <strong>sin registros</strong>}
      </p>

      <h3>Estado por cara</h3>
      <dl className="odonto-caras">
        {filas.map(([clave, nombre, valor]) => (
          <div key={clave} className={activa(clave) ? 'activa' : undefined}>
            <dt>{nombre}</dt>
            <dd>{valor ? <Condicion valor={valor} /> : <span className="odonto-suave">—</span>}</dd>
          </div>
        ))}
      </dl>

      {children && (
        <>
          <h3>Registrar hallazgo</h3>
          {children}
        </>
      )}

      <h3>Qué muestra el modelo</h3>
      {condiciones.length > 0 ? (
        <ul className="odonto-lista">
          {condiciones.map((c) => (
            <li key={c}><Condicion valor={c} /><span>{DESCRIPCION[c] ?? 'Condición registrada en el catálogo.'}</span></li>
          ))}
        </ul>
      ) : (
        <p className="odonto-suave">Diente sano: esmalte y raíz naturales.</p>
      )}

      {registros.length > 0 && (
        <>
          <h3>Historial</h3>
          {historial.length > 0 ? (
            <ul className="odonto-lista">
              {historial.map((r) => (
                <li key={r.id_histograma}>
                  <span className="odonto-suave">{fecha(r.fecha)}</span>
                  <Condicion valor={r.condicion} />
                  <span className="odonto-suave">{r.superficie ? nombreCara(r.superficie.toUpperCase(), m) : 'diente completo'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="odonto-suave">Sin registros.</p>
          )}
        </>
      )}

      <button type="button" className="boton boton-secundario" onClick={onCerrar}>Ver arcada completa</button>
    </section>
  );
}
