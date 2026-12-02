import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';

// Carga datos con GET cuando cambia la ruta. `recargar()` vuelve a pedirlos.
// Mientras recarga conserva los datos anteriores y descarta respuestas viejas.
export function useApi(ruta) {
  const [estado, setEstado] = useState({ datos: null, error: null, cargando: true });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vigente = true;
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    api(ruta)
      .then((datos) => vigente && setEstado({ datos, error: null, cargando: false }))
      .catch((error) => vigente && setEstado({ datos: null, error, cargando: false }));
    return () => { vigente = false; };
  }, [ruta, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  return { ...estado, recargar };
}
