// Colores por condición (relleno de superficie / contorno del diente completo).
export const COLOR_SUPERFICIE = {
  caries: '#c0392b',
  obturacion: '#2f6fb5',
  sellante: '#2e8b57',
  fractura: '#d98a00',
};

export const COLOR_DIENTE = {
  ausente: '#5b6b70',
  implante: '#6b4fa3',
  corona: '#0f766e',
  endodoncia: '#a64d79',
  'extraccion indicada': '#c2410c',
  sano: '#067647',
};

export const CODIGO = {
  ausente: 'Aus',
  implante: 'Imp',
  corona: 'Cor',
  endodoncia: 'End',
  'extraccion indicada': 'Ext',
  sano: 'Sano',
};

const rango = (desde, hasta) => {
  const paso = desde <= hasta ? 1 : -1;
  const lista = [];
  for (let n = desde; n !== hasta + paso; n += paso) lista.push(n);
  return lista;
};

// Numeración FDI vista de frente: cada fila tiene el lado derecho del paciente a la izquierda.
export const ARCADAS = {
  permanente: {
    superior: [rango(18, 11), rango(21, 28)],
    inferior: [rango(48, 41), rango(31, 38)],
  },
  temporal: {
    superior: [rango(55, 51), rango(61, 65)],
    inferior: [rango(85, 81), rango(71, 75)],
  },
};

// En los cuadrantes 1, 4, 5 y 8 el lado mesial (hacia la línea media) queda a la derecha del dibujo.
export const mesialADerecha = (diente) => [1, 4, 5, 8].includes(Math.floor(diente / 10));
