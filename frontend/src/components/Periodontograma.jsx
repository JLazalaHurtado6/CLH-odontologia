import { useState } from 'react';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { Cargando, ErrorApi } from './Estado.jsx';

// Sextantes en el orden en que se ven de frente al paciente (su derecha a la izquierda de la pantalla)
const SEXTANTES = [
  { n: 1, dientes: '18–14' }, { n: 2, dientes: '13–23' }, { n: 3, dientes: '24–28' },
  { n: 6, dientes: '48–44' }, { n: 5, dientes: '43–33' }, { n: 4, dientes: '34–38' },
];

export const CODIGOS = {
  0: 'Sano',
  1: 'Sangrado al sondaje',
  2: 'Cálculo u obturación desbordante',
  3: 'Bolsa de 4 a 5 mm',
  4: 'Bolsa de 6 mm o más',
  X: 'Sextante sin dientes',
};

const textoCodigo = (r) => (r.sin_dientes ? 'X' : String(r.codigo));

function Leyenda() {
  return (
    <ul className="perio-leyenda">
      {Object.entries(CODIGOS).map(([c, t]) => <li key={c}><b className={`perio-codigo perio-${c}`}>{c}</b>{t}</li>)}
      <li><b className="perio-codigo">*</b>Hallazgo especial</li>
    </ul>
  );
}

// Periodontograma de una consulta (GET/POST /api/consultas/{id}/periodontograma).
// Muestra los sextantes registrados y permite registrar los que faltan, todos en una transacción.
export default function Periodontograma({ idConsulta, onCambio }) {
  const registros = useApi(`/consultas/${idConsulta}/periodontograma`);
  const [valores, setValores] = useState({});   // { sextante: { codigo: '0'..'4' | 'X', especial } }
  const [error, setError] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [guardando, setGuardando] = useState(false);

  if (registros.error) return <ErrorApi error={registros.error} alReintentar={registros.recargar} />;
  if (!registros.datos) return <Cargando />;

  const porSextante = new Map(registros.datos.map((r) => [r.sextante, r]));
  const faltan = SEXTANTES.filter((s) => !porSextante.has(s.n));
  const elegidos = Object.entries(valores).filter(([, v]) => v.codigo !== '');
  const cambiar = (n, campo, valor) =>
    setValores((x) => ({ ...x, [n]: { codigo: '', especial: false, ...x[n], [campo]: valor } }));

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setAviso(null);
    setGuardando(true);
    try {
      await api(`/consultas/${idConsulta}/periodontograma`, {
        metodo: 'POST',
        cuerpo: elegidos.map(([n, v]) => ({
          sextante: Number(n),
          codigo: v.codigo === 'X' ? null : Number(v.codigo),
          sin_dientes: v.codigo === 'X',
          hallazgo_especial: v.especial,
        })),
      });
      setValores({});
      setAviso(`${elegidos.length} ${elegidos.length === 1 ? 'sextante registrado' : 'sextantes registrados'}.`);
      registros.recargar();
      onCambio?.();
    } catch (err) {
      setError(err);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="periodontograma" onSubmit={enviar}>
      <div className="perio-sextantes">
        {SEXTANTES.map((s) => {
          const r = porSextante.get(s.n);
          const v = valores[s.n] ?? { codigo: '', especial: false };
          return (
            <div key={s.n} className={r ? 'perio-sextante perio-registrado' : 'perio-sextante'}>
              <span className="perio-nombre">S{s.n} <small>{s.dientes}</small></span>
              {r ? (
                <span className={`perio-codigo perio-${textoCodigo(r)}`} title={CODIGOS[textoCodigo(r)]}>
                  {textoCodigo(r)}{r.hallazgo_especial ? '*' : ''}
                </span>
              ) : (
                <>
                  <label className="solo-lector" htmlFor={`s-${idConsulta}-${s.n}`}>Código del sextante {s.n}</label>
                  <select id={`s-${idConsulta}-${s.n}`} value={v.codigo} onChange={(e) => cambiar(s.n, 'codigo', e.target.value)}>
                    <option value="">—</option>
                    {Object.keys(CODIGOS).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <label className="perio-especial">
                    <input type="checkbox" checked={v.especial} disabled={v.codigo === ''}
                           onChange={(e) => cambiar(s.n, 'especial', e.target.checked)} /> *
                  </label>
                </>
              )}
            </div>
          );
        })}
      </div>
      <Leyenda />
      {error && <p className="estado estado-error" role="alert">{error.message}</p>}
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {faltan.length > 0 && (
        <div className="acciones">
          <button type="submit" className="boton" disabled={guardando || elegidos.length === 0}>
            {guardando ? 'Guardando…' : 'Registrar sextantes'}
          </button>
          <span className="secundario perio-ayuda">Cada sextante se registra una sola vez por consulta.</span>
        </div>
      )}
    </form>
  );
}
