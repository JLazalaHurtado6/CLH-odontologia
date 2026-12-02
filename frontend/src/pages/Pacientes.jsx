import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { Cargando, ErrorApi, Vacio } from '../components/Estado.jsx';
import Avatar from '../components/Avatar.jsx';
import Icono from '../components/Icono.jsx';

export default function Pacientes() {
  const [texto, setTexto] = useState('');
  const [buscar, setBuscar] = useState('');

  // Espera 300 ms tras la última tecla para no consultar en cada letra.
  useEffect(() => {
    const t = setTimeout(() => setBuscar(texto.trim()), 300);
    return () => clearTimeout(t);
  }, [texto]);

  const ruta = buscar ? `/pacientes?buscar=${encodeURIComponent(buscar)}` : '/pacientes';
  const { datos, error, cargando, recargar } = useApi(ruta);

  return (
    <>
      <div className="cabecera-pagina">
        <h1>Pacientes</h1>
        <Link to="/pacientes/nuevo" className="boton"><Icono nombre="mas" />Registrar paciente</Link>
      </div>

      <div className="buscador">
        <label htmlFor="buscar" className="solo-lector">Buscar paciente</label>
        <Icono nombre="buscar" />
        <input id="buscar" type="search" placeholder="Buscar por nombre o teléfono"
               value={texto} onChange={(e) => setTexto(e.target.value)} />
      </div>

      {error && <ErrorApi error={error} alReintentar={recargar} />}
      {!error && cargando && !datos && <Cargando />}
      {!error && datos && datos.length === 0 && (
        <Vacio>
          {buscar
            ? `No hay pacientes que coincidan con “${buscar}”.`
            : 'Aún no hay pacientes registrados. Registre el primero con el botón de arriba.'}
        </Vacio>
      )}
      {!error && datos && datos.length > 0 && (
        <>
          <p className="estado">{datos.length} {datos.length === 1 ? 'paciente' : 'pacientes'}</p>
          <div className="tabla-scroll">
            <table className="tabla">
              <thead>
                <tr><th>Nombre</th><th>Teléfono</th><th>Correo</th><th>Odontólogo</th></tr>
              </thead>
              <tbody>
                {datos.map((p) => (
                  <tr key={p.id_paciente}>
                    <td>
                      <span className="celda-persona">
                        <Avatar nombre={p.nombre} />
                        <Link to={`/pacientes/${p.id_paciente}`}>{p.nombre}</Link>
                      </span>
                    </td>
                    <td>{p.numero_telefono}</td>
                    <td>{p.correo || <span className="secundario">No registrado</span>}</td>
                    <td>{p.odontologo || <span className="secundario">Sin asignar</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
