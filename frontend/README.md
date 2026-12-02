# Front de CLH Odontología (React + Vite)

```bash
npm install
npm run dev      # http://localhost:5173, /api se redirige a la API de la VM
npm run build    # genera el resultado en ../front (lo que sirve Caddy)
```

- Para usar la API de Docker local: crear `frontend/.env.local` con `API_TARGET=http://localhost`.
- Hay que subir al commit `frontend/` **y** `front/` (la VM no ejecuta el build).
- Las escrituras desde desarrollo caen en la base de demostración: nombrar los datos "Prueba ...".
- El odontograma 3D (`src/odontograma/`, ruta `/pacientes/:id/odontograma`) usa Three.js: al traer esta rama, correr `npm install` antes de `npm run dev`.
