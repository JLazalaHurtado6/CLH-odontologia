import { CODIGO, COLOR_DIENTE, COLOR_SUPERFICIE, mesialADerecha } from '../utils/odontograma.js';

const ZONAS = {
  V: '0,0 40,0 30,10 10,10',
  L: '0,40 40,40 30,30 10,30',
  izquierda: '0,0 10,10 10,30 0,40',
  derecha: '40,0 30,10 30,30 40,40',
};

// Un diente dibujado con sus 5 superficies: V arriba, L abajo, O al centro y M/D a los lados.
export default function Diente({ numero, estado, seleccionado, abajo, nombresSuperficie, onElegir }) {
  const superficies = estado?.superficies ?? {};
  const completo = estado?.completo ?? null;
  const lados = mesialADerecha(numero) ? { derecha: 'M', izquierda: 'D' } : { derecha: 'D', izquierda: 'M' };

  const relleno = (s) =>
    superficies[s] ? COLOR_SUPERFICIE[superficies[s]] ?? '#8a979b' : 'var(--superficie)';

  const partes = [];
  if (completo) partes.push(`diente completo: ${completo}`);
  Object.entries(superficies).forEach(([s, c]) => partes.push(`${nombresSuperficie?.[s] ?? s}: ${c}`));
  const descripcion = `Diente ${numero}. ${partes.length ? partes.join(', ') : 'Sin registros'}`;

  const clases = ['diente'];
  if (abajo) clases.push('diente-abajo');
  if (seleccionado) clases.push('diente-sel');
  if (completo) clases.push('diente-completo');
  if (completo === 'ausente') clases.push('diente-ausente');

  return (
    <button type="button" className={clases.join(' ')} aria-pressed={seleccionado}
            aria-label={descripcion} title={descripcion} onClick={() => onElegir(numero)}
            style={completo ? { '--color-completo': COLOR_DIENTE[completo] ?? '#5b6b70' } : undefined}>
      <span className="diente-num">{numero}</span>
      <svg viewBox="0 0 40 40" aria-hidden="true" stroke="var(--tinta-suave)" strokeWidth="1">
        <polygon points={ZONAS.V} fill={relleno('V')} />
        <polygon points={ZONAS.L} fill={relleno('L')} />
        <polygon points={ZONAS.izquierda} fill={relleno(lados.izquierda)} />
        <polygon points={ZONAS.derecha} fill={relleno(lados.derecha)} />
        <rect x="10" y="10" width="20" height="20" fill={relleno('O')} />
        {completo === 'ausente' && (
          <g stroke="var(--tinta)" strokeWidth="3" strokeLinecap="round">
            <line x1="5" y1="5" x2="35" y2="35" />
            <line x1="35" y1="5" x2="5" y2="35" />
          </g>
        )}
      </svg>
      <span className="diente-codigo">{completo ? CODIGO[completo] ?? completo.slice(0, 3) : '\u00a0'}</span>
    </button>
  );
}
