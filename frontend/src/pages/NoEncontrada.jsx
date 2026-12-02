import { Link } from 'react-router-dom';
import Icono from '../components/Icono.jsx';

export default function NoEncontrada() {
  return (
    <section className="no-encontrada">
      <Icono nombre="diente" />
      <h1>Página no encontrada</h1>
      <p>La dirección no existe en la aplicación. Revise el enlace o vuelva al inicio.</p>
      <Link to="/" className="boton">Volver al inicio</Link>
    </section>
  );
}
