// Numeración FDI, medidas y nombres de cada pieza dental.

export const CARAS = ['O', 'M', 'D', 'V', 'L'];

// Medidas relativas (1 unidad ≈ 10 mm): ancho mesiodistal, grosor vestíbulo-lingual,
// alto de la corona, largo de la raíz y número de raíces. Índice = pieza (1 a 8, o 1 a 5 en temporales).
const D = (tipo, md, vl, h, raiz, raices) => ({ tipo, md, vl, h, raiz, raices });
const MEDIDAS = {
  permanente: {
    superior: [null, D('incisivo', 0.86, 0.70, 1.05, 1.30, 1), D('incisivo', 0.66, 0.60, 0.90, 1.30, 1),
      D('canino', 0.76, 0.80, 1.00, 1.70, 1), D('premolar', 0.70, 0.90, 0.82, 1.40, 2), D('premolar', 0.68, 0.90, 0.78, 1.40, 1),
      D('molar', 1.00, 1.10, 0.75, 1.25, 3), D('molar', 0.92, 1.08, 0.72, 1.20, 3), D('molar', 0.86, 1.02, 0.68, 1.05, 3)],
    inferior: [null, D('incisivo', 0.54, 0.58, 0.90, 1.25, 1), D('incisivo', 0.60, 0.62, 0.92, 1.35, 1),
      D('canino', 0.70, 0.78, 1.00, 1.60, 1), D('premolar', 0.70, 0.78, 0.82, 1.40, 1), D('premolar', 0.72, 0.82, 0.78, 1.45, 1),
      D('molar', 1.12, 1.02, 0.75, 1.35, 2), D('molar', 1.05, 0.98, 0.72, 1.30, 2), D('molar', 1.00, 0.95, 0.68, 1.15, 2)],
  },
  temporal: {
    superior: [null, D('incisivo', 0.65, 0.50, 0.60, 0.90, 1), D('incisivo', 0.52, 0.45, 0.56, 0.90, 1),
      D('canino', 0.70, 0.62, 0.66, 1.10, 1), D('molar', 0.73, 0.85, 0.55, 0.80, 3), D('molar', 0.90, 0.98, 0.58, 0.85, 3)],
    inferior: [null, D('incisivo', 0.42, 0.38, 0.50, 0.80, 1), D('incisivo', 0.47, 0.42, 0.52, 0.85, 1),
      D('canino', 0.60, 0.55, 0.62, 1.00, 1), D('molar', 0.78, 0.70, 0.55, 0.80, 2), D('molar', 0.98, 0.88, 0.56, 0.85, 2)],
  },
};

const PIEZAS = {
  permanente: ['', 'incisivo central', 'incisivo lateral', 'canino', 'primer premolar', 'segundo premolar',
    'primer molar', 'segundo molar', 'tercer molar'],
  temporal: ['', 'incisivo central', 'incisivo lateral', 'canino', 'primer molar', 'segundo molar'],
};

export const esTemporal = (numero) => numero >= 51;

export function datosDiente(numero) {
  const temporal = esTemporal(numero);
  const cuadrante = Math.floor(numero / 10) - (temporal ? 4 : 0);   // 1 a 4
  const pieza = numero % 10;
  const superior = cuadrante === 1 || cuadrante === 2;
  const lado = cuadrante === 1 || cuadrante === 4 ? -1 : 1;          // derecha del paciente = izquierda en pantalla
  const base = MEDIDAS[temporal ? 'temporal' : 'permanente'][superior ? 'superior' : 'inferior'][pieza];
  return {
    ...base, numero, temporal, cuadrante, pieza, superior, lado,
    anterior: base.tipo === 'incisivo' || base.tipo === 'canino',
    // En la geometría del diente, mesial (hacia la línea media) es +x o -x según el lado y la arcada
    signoMesial: (lado === 1 ? -1 : 1) * (superior ? -1 : 1),
  };
}

export function nombreDiente(m) {
  const pieza = PIEZAS[m.temporal ? 'temporal' : 'permanente'][m.pieza];
  const texto = `${pieza} ${m.superior ? 'superior' : 'inferior'} ${m.lado === -1 ? 'derecho' : 'izquierdo'}`;
  return texto[0].toUpperCase() + texto.slice(1) + (m.temporal ? ' (temporal)' : '');
}

export function nombreCara(cara, m) {
  return {
    O: m.anterior ? 'incisal' : 'oclusal', M: 'mesial', D: 'distal', V: 'vestibular',
    L: m.superior ? 'palatina' : 'lingual', raiz: 'raíz',
  }[cara] ?? cara;
}
