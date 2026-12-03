import { useState } from 'react';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { Cargando, ErrorApi, Vacio } from '../components/Estado.jsx';
import FormularioEmpleado, { CARGOS } from '../components/FormularioEmpleado.jsx';
import { useConfirmacion } from '../components/Confirmacion.jsx';
import Icono from '../components/Icono.jsx';
import Imagen from '../components/Imagen.jsx';
import Avatar from '../components/Avatar.jsx';

// Personal de la clínica: GET, POST, PUT y DELETE /api/empleados
export default function Personal() {
  const [cargo, setCargo] = useState('');
  const { datos, error, cargando, recargar } = useApi(cargo ? `/empleados?cargo=${cargo}` : '/empleados');
  const [editando, setEditando] = useState(null);   // null | 'nuevo' | empleado
  const [aviso, setAviso] = useState(null);
  const [errorAccion, setErrorAccion] = useState(null);
  const [confirmar, dialogo] = useConfirmacion();

  const abrir = (valor) => { setAviso(null); setErrorAccion(null); setEditando(valor); };

  async function guardar(cuerpo) {
    if (editando === 'nuevo') await api('/empleados', { metodo: 'POST', cuerpo });
    else await api(`/empleados/${editando.id_empleado}`, { metodo: 'PUT', cuerpo });
    setAviso(editando === 'nuevo' ? `${cuerpo.nombre} quedó registrado.` : `Datos de ${cuerpo.nombre} actualizados.`);
    setEditando(null);
    recargar();
  }

  async function eliminar(emp) {
    const si = await confirmar({ titulo: `¿Eliminar a ${emp.nombre}?`, mensaje: 'Esta acción no se puede deshacer.', aceptar: 'Eliminar' });
    if (!si) return;
    setAviso(null);
    setErrorAccion(null);
    try {
      await api(`/empleados/${emp.id_empleado}`, { metodo: 'DELETE' });
      if (editando?.id_empleado === emp.id_empleado) setEditando(null);
      setAviso(`${emp.nombre} fue eliminado.`);
      recargar();
    } catch (err) {
      setErrorAccion(err.status === 409
        ? new Error(`No se puede eliminar a ${emp.nombre}: tiene pacientes, tratamientos o consultas registrados.`)
        : err);
    }
  }

  return (
    <>
      <div className="cabecera-pagina">
        <h1>Personal</h1>
        {!editando && <button type="button" className="boton" onClick={() => abrir('nuevo')}><Icono nombre="mas" />Registrar empleado</button>}
      </div>

      <Imagen className="banner" src="/img/equipo.jpg" enfoque="50% 18%"
              alt="El equipo de odontólogos de CLH Odontología con bata blanca"
              descripcion="Foto del equipo: odontólogos y recepción en el consultorio, con bata y en tono cercano">
        <strong>El equipo de CLH Odontología</strong>
        <span>Odontólogos, recepción y administración</span>
      </Imagen>

      {aviso && <p className="aviso" role="status"><Icono nombre="listo" />{aviso}</p>}
      {errorAccion && <p className="estado estado-error" role="alert">{errorAccion.message}</p>}

      {editando && (
        <section className="seccion-formulario">
          <h2>{editando === 'nuevo' ? 'Registrar empleado' : `Editar a ${editando.nombre}`}</h2>
          <FormularioEmpleado key={editando === 'nuevo' ? 'nuevo' : editando.id_empleado}
                              inicial={editando === 'nuevo' ? {} : editando}
                              etiquetaGuardar={editando === 'nuevo' ? 'Registrar empleado' : 'Guardar cambios'}
                              onGuardar={guardar} onCancelar={() => setEditando(null)} />
        </section>
      )}

      <div className="buscador">
        <label htmlFor="filtro-cargo" className="solo-lector">Filtrar por cargo</label>
        <select id="filtro-cargo" className="filtro" value={cargo} onChange={(e) => setCargo(e.target.value)}>
          <option value="">Todos los cargos</option>
          {Object.entries(CARGOS).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
        </select>
      </div>

      {error && <ErrorApi error={error} alReintentar={recargar} />}
      {!error && cargando && !datos && <Cargando />}
      {!error && datos && datos.length === 0 && <Vacio>No hay empleados con ese cargo.</Vacio>}
      {!error && datos && datos.length > 0 && (
        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr><th>Nombre</th><th>Cargo</th><th>Teléfono</th><th>Correo</th><th>Pacientes</th><th><span className="solo-lector">Acciones</span></th></tr>
            </thead>
            <tbody>
              {datos.map((emp) => (
                <tr key={emp.id_empleado}>
                  <td><span className="celda-persona"><Avatar nombre={emp.nombre} />{emp.nombre}</span></td>
                  <td><span className={`insignia insignia-cargo-${emp.cargo}`}>{CARGOS[emp.cargo] ?? emp.cargo}</span></td>
                  <td>{emp.numero_telefono}</td>
                  <td>{emp.correo || <span className="secundario">No registrado</span>}</td>
                  <td>{emp.cargo === 'odontologo' ? emp.pacientes_asignados : <span className="secundario">—</span>}</td>
                  <td>
                    <div className="acciones-fila">
                      <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => abrir(emp)}>Editar</button>
                      <button type="button" className="boton boton-peligro boton-pequeno" onClick={() => eliminar(emp)}>Eliminar</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {dialogo}
    </>
  );
}
