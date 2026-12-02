import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { Cargando, ErrorApi } from './Estado.jsx';
import Campo from './Campo.jsx';
import { CARAS, datosDiente, nombreCara } from '../odontograma/anatomia.js';
import { etiquetaCondicion } from '../odontograma/condiciones.js';
import { capitalizar, fecha } from '../utils/formato.js';

// Registra una condición en el diente elegido en el visor 3D (POST /api/odontograma).
// `consultas` y `catalogos` son los resultados de useApi; `cara` es la del clic.
export default function FormularioHallazgo({ idPaciente, numero, cara, consultas, catalogos, onRegistrado }) {
  const m = datosDiente(numero);
  const [v, setV] = useState({
    id_condicion: '',
    superficie: CARAS.includes(cara) ? cara : 'O',
    id_consulta: String(consultas.datos?.[0]?.id_consulta ?? ''),
  });
  const [error, setError] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (e) => setV((x) => ({ ...x, [e.target.name]: e.target.value }));

  // Un clic en otra cara del mismo diente la deja elegida
  useEffect(() => {
    if (CARAS.includes(cara)) setV((x) => ({ ...x, superficie: cara }));
  }, [cara]);

  // Cuando llegan las consultas, se propone la más reciente
  useEffect(() => {
    const primera = consultas.datos?.[0]?.id_consulta;
    if (primera) setV((x) => (x.id_consulta ? x : { ...x, id_consulta: String(primera) }));
  }, [consultas.datos]);

  if (consultas.error) return <ErrorApi error={consultas.error} alReintentar={consultas.recargar} />;
  if (catalogos.error) return <ErrorApi error={catalogos.error} alReintentar={catalogos.recargar} />;
  if (!consultas.datos || !catalogos.datos) return <Cargando />;

  if (consultas.datos.length === 0) {
    return (
      <p className="odonto-suave">
        Para registrar hallazgos el paciente necesita al menos una consulta.{' '}
        <Link to={`/pacientes/${idPaciente}`}>Regístrela en la ficha.</Link>
      </p>
    );
  }

  const condiciones = catalogos.datos.condiciones;
  const elegida = condiciones.find((c) => String(c.id_condicion) === v.id_condicion);
  const porCara = elegida?.aplica_a === 'superficie';
  const opcion = (c) => (
    <option key={c.id_condicion} value={c.id_condicion}>{capitalizar(etiquetaCondicion(c.condicion))}</option>
  );

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setAviso(null);
    setGuardando(true);
    try {
      await api('/odontograma', {
        metodo: 'POST',
        cuerpo: {
          id_consulta: Number(v.id_consulta),
          diente: m.numero,
          superficie: porCara ? v.superficie : null,
          id_condicion: Number(v.id_condicion),
        },
      });
      const donde = porCara ? `la cara ${nombreCara(v.superficie, m)} del diente ${m.numero}` : `el diente ${m.numero}`;
      setAviso(`Registrado: ${etiquetaCondicion(elegida.condicion)} en ${donde}.`);
      setV((x) => ({ ...x, id_condicion: '' }));
      await onRegistrado();
    } catch (err) {
      setError(err);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="formulario formulario-plano odonto-formulario" onSubmit={enviar}>
      <Campo etiqueta="Condición" id="h-condicion">
        <select id="h-condicion" name="id_condicion" value={v.id_condicion} onChange={cambiar} required>
          <option value="" disabled>Elija una condición</option>
          <optgroup label="En una cara">{condiciones.filter((c) => c.aplica_a === 'superficie').map(opcion)}</optgroup>
          <optgroup label="Diente completo">{condiciones.filter((c) => c.aplica_a === 'diente').map(opcion)}</optgroup>
        </select>
      </Campo>
      {porCara && (
        <Campo etiqueta="Cara" id="h-cara">
          <select id="h-cara" name="superficie" value={v.superficie} onChange={cambiar}>
            {CARAS.map((c) => <option key={c} value={c}>{capitalizar(nombreCara(c, m))}</option>)}
          </select>
        </Campo>
      )}
      <Campo etiqueta="Consulta" id="h-consulta" ayuda="Los registros del odontograma no se pueden editar ni eliminar.">
        <select id="h-consulta" name="id_consulta" value={v.id_consulta} onChange={cambiar} required>
          {consultas.datos.map((c) => (
            <option key={c.id_consulta} value={c.id_consulta}>{fecha(c.fecha)} · {c.motivo}</option>
          ))}
        </select>
      </Campo>
      {error && <p className="estado estado-error" role="alert">{error.message}</p>}
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      <div className="acciones">
        <button type="submit" className="boton" disabled={guardando || !v.id_condicion}>
          {guardando ? 'Guardando…' : 'Registrar hallazgo'}
        </button>
      </div>
    </form>
  );
}
