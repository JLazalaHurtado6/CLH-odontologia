// Iniciales de una persona (no se usan fotos de pacientes). El tono alterna según el nombre.
export default function Avatar({ nombre = '', grande = false }) {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  const iniciales = (partes.length > 1 ? partes[0][0] + partes[1][0] : nombre.slice(0, 2)).toUpperCase();
  const tono = [...nombre].reduce((suma, c) => suma + c.charCodeAt(0), 0) % 2 ? 'avatar-encia' : '';
  return (
    <span className={['avatar', tono, grande ? 'avatar-grande' : ''].filter(Boolean).join(' ')} aria-hidden="true">
      {iniciales}
    </span>
  );
}
