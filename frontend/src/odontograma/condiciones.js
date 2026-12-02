// Condiciones del odontograma (catálogo `condicion` de la base): color, nombre y qué muestra cada modelo 3D.

export const COLORES = {
  sano: '#f3efe6', caries: '#e53935', obturacion: '#1e88e5', sellante: '#43a047', fractura: '#fb8c00',
  corona: '#fbc02d', implante: '#78909c', endodoncia: '#8e24aa', 'extraccion indicada': '#d81b60',
};
export const COLOR_RAIZ = '#d9cbb3';
export const COLOR_AUSENTE = '#b0bec5';
export const CONDICIONES = [...Object.keys(COLORES), 'ausente'];

const ETIQUETAS = { obturacion: 'obturación', 'extraccion indicada': 'extracción indicada' };
export const etiquetaCondicion = (c) => ETIQUETAS[c] ?? c;
export const colorCondicion = (c) => (c === 'ausente' ? COLOR_AUSENTE : COLORES[c] ?? '#9e9e9e');

export const DESCRIPCION = {
  caries: 'Lesión cariosa: la cara afectada se hunde y se tiñe de rojo.',
  obturacion: 'Restauración (resina o amalgama) en azul sobre la cara tratada.',
  sellante: 'Capa delgada de sellante en verde sobre la cara.',
  fractura: 'Falta un fragmento del borde; la superficie fracturada se ve en naranja.',
  corona: 'Corona protésica metálica que cubre toda la parte visible del diente.',
  implante: 'Tornillo de titanio en lugar de la raíz, con su corona encima.',
  endodoncia: 'Diente translúcido para ver la cámara pulpar y los conductos obturados (morado).',
  'extraccion indicada': 'Diente teñido y marcado con una X: está indicado extraerlo.',
  ausente: 'No hay diente: solo queda su silueta en el hueco.',
};

// Con el diente ausente o con implante, las caras registradas antes ya no aplican.
export const anulaSuperficies = (completo) => completo === 'ausente' || completo === 'implante';

// Condiciones visibles de un registro de `estado_actual` (sin repetir y sin "sano").
export function condicionesDe(registro) {
  if (!registro) return [];
  const lista = [];
  if (registro.completo && registro.completo !== 'sano') lista.push(registro.completo);
  if (!anulaSuperficies(registro.completo)) {
    for (const c of Object.values(registro.superficies ?? {})) {
      if (c !== 'sano' && !lista.includes(c)) lista.push(c);
    }
  }
  return lista;
}

// Datos de ejemplo con todos los estados (mismo formato que GET /api/pacientes/{id}/odontograma).
export const EJEMPLO = [
  { diente: 11, completo: null, superficies: { V: 'fractura' } },
  { diente: 14, completo: 'extraccion indicada', superficies: {} },
  { diente: 16, completo: null, superficies: { O: 'obturacion' } },
  { diente: 17, completo: null, superficies: { O: 'sellante' } },
  { diente: 21, completo: 'corona', superficies: {} },
  { diente: 24, completo: null, superficies: { O: 'caries', M: 'caries' } },
  { diente: 26, completo: 'endodoncia', superficies: {} },
  { diente: 36, completo: 'ausente', superficies: {} },
  { diente: 37, completo: null, superficies: { V: 'caries', O: 'obturacion' } },
  { diente: 41, completo: null, superficies: { L: 'sellante' } },
  { diente: 46, completo: 'implante', superficies: {} },
];
export const EJEMPLO_TEMPORAL = [
  { diente: 51, completo: null, superficies: { V: 'fractura' } },
  { diente: 54, completo: null, superficies: { O: 'caries' } },
  { diente: 65, completo: 'endodoncia', superficies: {} },
  { diente: 74, completo: null, superficies: { O: 'obturacion' } },
  { diente: 75, completo: null, superficies: { O: 'sellante' } },
  { diente: 82, completo: 'extraccion indicada', superficies: {} },
  { diente: 84, completo: 'corona', superficies: {} },
];
