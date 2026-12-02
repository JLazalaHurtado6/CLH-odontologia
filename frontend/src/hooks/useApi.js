import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';

// Carga datos con GET al montar la página. `recargar()` vuelve a pedirlos.
export function useApi(ruta) {
  const [estado, setEstado] = useState({ datos: null, error: null, cargando: true });

  const cargar = useCallback(() => {
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    api(ruta)
      .then((datos) => setEstado({ datos, error: null, cargando: false }))
      .catch((error) => setEstado({ datos: null, error, cargando: false }));
  }, [ruta]);

  useEffect(cargar, [cargar]);

  return { ...estado, recargar: cargar };
}
