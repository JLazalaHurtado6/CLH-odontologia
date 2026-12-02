export const fecha = (iso) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });

// Fecha de hoy como AAAA-MM-DD en la zona horaria local.
export const hoyISO = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

// Días desde hoy hasta la fecha (negativo si ya pasó).
export const diasHasta = (iso) => {
  const hoy = new Date(hoyISO() + 'T00:00:00');
  return Math.round((new Date(iso + 'T00:00:00') - hoy) / 86400000);
};

export const plazo = (dias) => {
  if (dias < 0) return `Vencido hace ${-dias} ${dias === -1 ? 'día' : 'días'}`;
  if (dias === 0) return 'Es hoy';
  return `En ${dias} ${dias === 1 ? 'día' : 'días'}`;
};

export const capitalizar = (texto) => (texto ? texto[0].toUpperCase() + texto.slice(1) : '');
