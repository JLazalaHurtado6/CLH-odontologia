import { Link } from 'react-router-dom';
import Icono from '../components/Icono.jsx';
import { CARGOS } from '../components/FormularioEmpleado.jsx';
import { useSesion } from '../hooks/useSesion.jsx';
import { rutaInicial, SECCIONES, seccionesDe } from '../utils/permisos.js';

// Se muestra cuando alguien abre la dirección de una sección que su cargo no tiene
// (por ejemplo, recepción escribe /reportes en la barra del navegador).
export default function SinAcceso({ seccion }) {
  const { empleado } = useSesion();
  const cargo = (CARGOS[empleado.cargo] ?? empleado.cargo ?? 'empleado').toLowerCase();
  const inicial = seccionesDe(empleado.cargo)[0];

  return (
    <section className="no-encontrada">
      <Icono nombre="llave" />
      <h1>{SECCIONES[seccion]?.texto ?? 'Esta sección'} no está disponible para su cargo</h1>
      <p>
        Inició sesión como {cargo}. Si necesita esta sección, un administrador puede cambiar su cargo
        en Personal.
      </p>
      <Link to={rutaInicial(empleado.cargo)} className="boton">
        {inicial ? `Ir a ${inicial.texto}` : 'Volver'}
      </Link>
    </section>
  );
}
