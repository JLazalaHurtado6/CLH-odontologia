# Guía del front: cómo se publica con Caddy

El front se publica en la misma VM y el mismo dominio que la API: `https://clh-odontologia.northcentralus.cloudapp.azure.com`. Caddy sirve los archivos de la carpeta `front/` y reenvía `/api` a la API, así que el front llama a la API con rutas relativas y no tiene que manejar certificados ni CORS.

## Cómo funciona

```
                    Navegador
                        │  HTTPS (puerto 443)
                        ▼
        Caddy · contenedor odontologia-web
        (certificado de Let's Encrypt, redirige http a https)
              │                              │
   cualquier otra ruta          /api, /docs, /redoc, /openapi.json
              ▼                              ▼
     Carpeta front/              API · contenedor odontologia-api
     (aquí va su trabajo)        (FastAPI, puerto 8000, no es pública)
                                             │  SQL por la red interna
                                             ▼
                                 MySQL · contenedor odontologia-db
```

Caddy mira la ruta de cada petición. Si empieza por `/api`, o es `/docs`, `/redoc` u `/openapi.json`, la reenvía a la API; cualquier otra ruta la busca como archivo en `front/` y, si no existe, devuelve `index.html`. La API y MySQL no están expuestos a internet: la única puerta de entrada es Caddy, por los puertos 80 y 443.

## Dónde van los archivos

Todo lo que el navegador descarga va en la carpeta `front/` del repositorio, con `index.html` en la raíz de esa carpeta. Caddy la sirve tal cual: cuando cambian los archivos no hay que reiniciar nada.

**Sin framework (HTML, CSS y JavaScript):** trabajen directamente en `front/`.

```
front/
├── index.html
├── css/estilos.css
├── js/api.js
└── img/logo.png
```

En el HTML, las rutas a los archivos pueden ser absolutas desde la raíz (`/css/estilos.css`) o relativas (`css/estilos.css`).

**Con framework (React o Vue con Vite, Angular, etc.):** el código fuente va en una carpeta `frontend/` en la raíz del repositorio, y el build se genera dentro de `front/`. Así la VM no necesita Node: solo sirve el resultado. Con Vite:

```js
// frontend/vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/',
  build: { outDir: '../front', emptyOutDir: true },
});
```

`npm run build` deja los archivos listos en `front/`, y `emptyOutDir` borra el build anterior antes de generar el nuevo. Con otro framework, configuren la carpeta de salida para que `index.html` quede directamente en `front/`, no en una subcarpeta.

Reglas:

- No usen para sus páginas las rutas `/api`, `/docs`, `/redoc` ni `/openapi.json`: Caddy se las manda a la API.
- Las rutas del router de un framework (por ejemplo `/pacientes/4`) funcionan aunque se recargue la página: si no existe un archivo con ese nombre, Caddy devuelve `index.html` y el router se encarga.
- `node_modules/` no se sube al repositorio.
- El `index.html` que hay hoy en `front/` es temporal (solo comprueba la conexión con la API): reemplácenlo con el suyo.

## Cómo llamar a la API

Publicado en la VM, el front llama a la API con rutas relativas: `fetch('/api/pacientes')`. El navegador las resuelve contra el mismo dominio, así que no hay CORS de por medio y nada cambia si más adelante cambia el dominio. Los endpoints, los cuerpos JSON, los errores y una función base `api()` están en [docs/API.md](API.md) y en [Swagger](https://clh-odontologia.northcentralus.cloudapp.azure.com/docs).

Mientras desarrollan en su computador, el front corre en `localhost` y la API sigue en la VM. Hay dos formas de conectarlos.

**Con Vite (recomendada si usan framework):** el servidor de desarrollo reenvía `/api` a la VM, igual que Caddy en producción, y el código usa `/api` siempre.

```js
// frontend/vite.config.js, dentro de defineConfig({ ... })
server: {
  proxy: {
    '/api': {
      target: 'https://clh-odontologia.northcentralus.cloudapp.azure.com',
      changeOrigin: true,
    },
  },
},
```

**Sin framework (Live Server u otro servidor local):** la dirección se elige según cómo se abrió la página. Si la dirección lleva puerto (por ejemplo `:5500` de Live Server), usa la API publicada; en la VM o con Docker local no lleva puerto, y usa `/api`. La API tiene CORS abierto, así que la llamada desde `localhost` funciona.

```js
// front/js/api.js
const API = location.port
  ? 'https://clh-odontologia.northcentralus.cloudapp.azure.com/api'
  : '/api';
```

**Cuidado:** la API publicada usa la base de la demo. Lo que creen desde su computador queda guardado ahí, y las consultas y el odontograma no se pueden borrar porque los triggers lo impiden. Para probar escrituras usen pacientes llamados "Prueba …", o levanten su propia copia con Docker (siguiente sección).

## Probar todo en su computador con Docker (opcional)

Con Docker Desktop pueden levantar en su computador la misma arquitectura (MySQL, API y Caddy), con una base propia que arranca con los datos de prueba. Sirve para probar escrituras sin tocar la base de la demo y para ver el front servido por Caddy antes de publicarlo.

En PowerShell:

```powershell
git clone https://github.com/USUARIO/clh-odontologia.git
cd clh-odontologia
copy .env.example .env
notepad .env
docker compose up -d --build
docker compose ps
```

En el `.env` hay que cambiar dos cosas:

- Las contraseñas, solo con letras y números.
- `DOMINIO=:80`. Con el dominio real, Caddy intentaría pedir un certificado que solo la VM puede obtener; con `:80` sirve por HTTP en `http://localhost`.

Cuando `docker compose ps` muestre los tres contenedores arriba, abran `http://localhost` para ver el front y `http://localhost/docs` para la API. Lo que pongan en `front/` aparece al recargar. Si usan Vite, cambien el `target` del proxy a `http://localhost` para trabajar contra esta base local.

- Si `odontologia-db` no arranca y el log dice que el puerto 3306 está ocupado, es porque tienen MySQL instalado en Windows. Detengan ese servicio con `net stop MySQL80` en una terminal de administrador.
- `docker compose down` apaga todo y conserva los datos. `docker compose down -v` además borra la base; al volver a subir, se recrea desde los scripts de `db/init`.

## Cómo se publica su trabajo

El repositorio de GitHub es el único camino para llevar cambios a la VM: nadie copia archivos a mano. Lo que está en la rama `main` es lo que queda publicado.

1. Clonen el repositorio una sola vez.
2. Antes de empezar a trabajar, traigan lo último de `main`.
3. Trabajen en una rama propia, con nombre `front/<tema>`.
4. Hagan commit de sus cambios y suban la rama.
5. En GitHub abran un Pull Request de su rama hacia `main`.
6. Después de revisarlo, se hace el merge a `main`.
7. Quien maneja la VM publica con `git pull` dentro de `~/proyecto-odontologia`. Caddy sirve los archivos nuevos de inmediato, sin reiniciar.

Los comandos de los pasos 1 a 4:

```powershell
git clone https://github.com/USUARIO/clh-odontologia.git
cd clh-odontologia

git checkout main
git pull

git checkout -b front/pacientes

git add front frontend
git commit -m "Pantalla de pacientes"
git push -u origin front/pacientes
```

Reglas:

- Sus cambios van en `front/` y `frontend/`. `app/`, `db/`, `proxy/` y `docker-compose.yml` son del backend: si necesitan algo ahí (un endpoint nuevo, otro campo), pídanlo.
- Si usan framework, suban también el build que queda en `front/`: la VM no compila, solo sirve lo que hay en esa carpeta.
- Nunca suban `.env`, llaves `.pem` ni `node_modules/`.
- Si un merge trae conflictos en los archivos del build, no los arreglen a mano: traigan `main`, corran `npm run build` otra vez y suban el resultado.

## Problemas comunes

| Síntoma | Causa | Qué hacer |
| --- | --- | --- |
| Después de publicar se sigue viendo la versión anterior | El navegador guardó los archivos viejos | Recargar con Ctrl + F5 |
| La página sale en blanco y la consola muestra 404 en los `.js` o `.css` | `index.html` no quedó en la raíz de `front/`, o `base` no es `/` | Revisar la carpeta de salida del build y `base: '/'` |
| Al recargar una ruta como `/pacientes/4` sale 404 | No hay `index.html` en `front/` | Verificar que el build lo generó |
| Desde Live Server, `fetch('/api/...')` devuelve 404 | En local, `/api` apunta a Live Server y no a la VM | Usar la constante `API` de "Cómo llamar a la API" |
| La consola muestra "Mixed Content" | Se llamó a la API con `http://` desde una página `https://` | Usar `https://` o la ruta relativa `/api` |
| La API responde 400 con `"origen": "trigger"` | Una regla de la base rechazó la operación | Mostrar `detail` al usuario; las reglas están en [docs/API.md](API.md) |
| La API responde 503 "No hay conexión con la base de datos" | El contenedor de MySQL está caído o reiniciándose | Avisar a quien maneja la VM |
