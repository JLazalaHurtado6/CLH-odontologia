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

## Inicio de sesión

- Todas las pantallas piden sesión: sin ella, la app abre `/login` y, al entrar, vuelve a la página que se había pedido.
- `src/hooks/useSesion.jsx` guarda la sesión (código y datos del empleado) en `sessionStorage` y la confirma con `GET /api/auth/yo` al recargar.
- `src/api/client.js` envía el código en cada petición (`Authorization: Bearer ...`). Si la API responde 401 con sesión, la borra y la app vuelve a `/login`.
- En la barra lateral están el empleado con sesión, el acceso a `/contrasena` (cambiar contraseña) y el botón para cerrar sesión.

## Permisos por cargo

El cargo del empleado (`empleado.cargo`, que llega en la sesión) decide qué secciones ve. La lista está en `src/utils/permisos.js`:

| Cargo | Secciones |
|---|---|
| Administrador | Inicio, Pacientes, Reportes, Personal y Catálogo |
| Odontólogo | Pacientes y Catálogo (entra directo a Pacientes) |
| Recepción | Inicio, Pacientes y Catálogo |

- El menú solo muestra las secciones del cargo.
- Si alguien escribe a mano la dirección de una sección que no tiene (por ejemplo `/personal`), ve la pantalla "no está disponible para su cargo" con un botón a su primera sección.
- Después del login, la app vuelve a la página pedida solo si el cargo puede verla.
- En Inicio, los indicadores enlazan a Reportes solo para quien tiene Reportes, y las tarjetas de "Qué puede encontrar aquí" muestran solo las secciones del cargo.
- `useSesion()` expone `puede('reportes')` para preguntar por una sección desde cualquier componente.
- Esto solo decide qué muestra el front: la API no revisa el cargo.

## Diseño (paso 11)

Los colores, radios, sombras y tiempos de animación están como variables al inicio de `src/styles/global.css`
(`--bg-surface`, `--text-primary`, `--accent-primary`, `--status-danger`, `--dur-media`, etc.). Para cambiar un color en toda
la app basta con cambiar su variable. Todos los pares de texto y fondo cumplen contraste WCAG AA, y las animaciones se
apagan si el sistema tiene activado "reducir movimiento".

### Fotos

Van en `frontend/public/img/` (Vite las copia a `front/img/` al hacer `npm run build`). Mientras un archivo no exista, la app
muestra en su lugar un marcador con la descripción de la foto que va ahí. Use fotos propias o con licencia de uso libre, y sin
pacientes reconocibles (o con su consentimiento).

| Archivo | Dónde se ve | Qué foto | Tamaño sugerido |
|---|---|---|---|
| `img/consultorio.jpg` | Inicio | Consultorio luminoso: sillón y equipo con luz natural | 1600 × 1200 (4:3) |
| `img/equipo.jpg` | Personal | El equipo con bata, en tono cercano | 2000 × 400 (5:1) |
| `img/tratamientos/<nombre>.jpg` | Catálogo | Una por tratamiento, con el nombre en minúsculas, sin tildes y con guiones: `limpieza.jpg`, `ortodoncia.jpg`, `endodoncia.jpg`, `periodoncia.jpg`, `blanqueamiento.jpg`, `implante-dental.jpg`, `control-general.jpg`, `extraccion.jpg` | 1200 × 750 (16:10) |

JPG de menos de 300 KB cada una para que la página cargue rápido.
