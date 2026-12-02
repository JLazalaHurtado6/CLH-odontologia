import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { Cargando, ErrorApi } from '../components/Estado.jsx';
import FormularioPaciente from '../components/FormularioPaciente.jsx';

export default function PacienteNuevo() {
  const navegar = useNavigate();
  const catalogos = useApi('/catalogos');

  async function guardar(datos) {
    const { id_paciente } = await api('/pacientes', { metodo: 'POST', cuerpo: datos });
    navegar(`/pacientes/${id_paciente}`, { state: { creado: true } });
  }

  return (
    <>
      <p className="migas"><Link to="/pacientes">← Pacientes</Link></p>
      <h1>Registrar paciente</h1>
      {catalogos.error && <ErrorApi error={catalogos.error} alReintentar={catalogos.recargar} />}
      {catalogos.cargando && !catalogos.datos && <Cargando />}
      {catalogos.datos && (
        <FormularioPaciente
          conExtras
          odontologos={catalogos.datos.odontologos}
          etiquetaGuardar="Registrar paciente"
          onGuardar={guardar}
          onCancelar={() => navegar('/pacientes')}
        />
      )}
    </>
  );
}
