# CLH Odontología — Proyecto final de Bases de Datos

Sistema para una clínica odontológica: registra pacientes y su historia clínica, asigna odontólogos, gestiona tratamientos y consultas, y lleva el odontograma y el periodontograma de cada paciente. La base de datos aplica las reglas clínicas con triggers, restricciones CHECK, funciones y procedimientos almacenados, y una API REST las expone al front.

## Arquitectura

```
Navegador ──HTTPS──► Contenedor web (Caddy) ──┬── /            → archivos del front (carpeta front/)
                                              └── /api, /docs  → Contenedor app (FastAPI) ──► Contenedor db (MySQL 8.0)
                                                                                                  │
                                                                                        volumen mysql_data
```

- Sitio: `https://clh-odontologia.northcentralus.cloudapp.azure.com` (API en `/api`, documentación en `/docs`).
- El contenedor **web** obtiene y renueva el certificado HTTPS automáticamente y redirige `http://` a `https://`.
- El cliente nunca habla con la base de datos. La API tampoco se publica directamente: solo se llega a ella a través de **web**. MySQL no está expuesto a internet: su puerto 3306 solo es accesible desde la propia VM.
- La API se conecta a la base usando el nombre del servicio `db` como host.
- La lógica programable (vistas, funciones, procedimientos y triggers) se carga con los scripts de `db/init` la primera vez que arranca la base.
- El volumen `mysql_data` conserva los datos aunque el contenedor se reinicie o se recree.
- Despliegue: VM Ubuntu 24.04 en Azure (`vm-odontologia`, IP 20.98.44.131), orquestada con Docker Compose. Puertos abiertos: 22 (SSH), 80 y 443.

## Estructura del repositorio

```
proyecto/
├── docker-compose.yml        # servicios db (MySQL 8.0), app (API) y web (Caddy)
├── .env.example              # variables de entorno (copiar como .env)
├── .gitignore                # .env, llaves, respaldos y node_modules no se suben
├── .gitattributes            # finales de línea LF (los scripts corren en Linux)
├── README.md
├── app/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── src/
│       ├── main.py           # endpoints de la API
│       └── db.py             # conexión y transacciones con MySQL
├── front/                    # lo que sirve Caddy (HTML, CSS, JS o el build del framework)
│   └── index.html
├── frontend/                 # (opcional) código fuente del front si usa framework
├── proxy/
│   └── Caddyfile             # HTTPS, front y proxy a la API
├── db/
│   ├── init/                 # se ejecutan en orden al crear la base
│   │   ├── 01_schema.sql     # tablas, CHECK, vistas y triggers
│   │   ├── 02_functions.sql
│   │   ├── 03_procedures.sql
│   │   ├── 04_login.sql      # credencial, vista sesiones_personal y fn_sesion_valida
│   │   └── 06_seed.sql       # datos de prueba
│   └── pruebas_funciones_procedimientos.sql
└── docs/
    ├── API.md                # endpoints de la API para el front
    ├── FRONT.md              # cómo se publica el front con Caddy y cómo trabajar con el repositorio
    └── modelo.mwb            # modelo de la base en MySQL Workbench
```

## Lógica en la base de datos

| Tipo | Nombre | Propósito |
|---|---|---|
| Función | `fn_odontologo_asignado(id_paciente)` | Devuelve el odontólogo asignado. La usan el procedimiento de tratamientos y la API al registrar consultas |
| Función | `fn_proximo_control(id_tratamiento_paciente)` | Última consulta (o inicio) + frecuencia de control del tratamiento. Alimenta `/api/controles` |
| Función | `fn_sesion_valida(token)` | Devuelve el empleado dueño de una sesión activa (8 horas). La API la usa para revisar cada petición |
| Procedimiento | `sp_registrar_paciente(...)` | Usuario, paciente, historia clínica y asignación en una transacción |
| Procedimiento | `sp_iniciar_tratamiento(...)` | Tratamiento y, si arranca en proceso, su consulta de apertura, en una transacción |
| Vistas | `pacientes_registrados`, `pacientes_activos`, `pacientes_pendientes`, `pacientes_abandonaron` | Pacientes según el estado de sus tratamientos (todas combinan varias tablas) |
| Vista | `sesiones_personal` | Estado de la sesión de cada empleado: activa, vencida o sin sesión |
| Triggers | 12 (`paciente_ai`, `asignacion_bi/bu`, `tratamiento_bi/bu`, `consulta_bi/bu/bd`, `histograma_bi/bu/bd`, `historia_bi`) | Validaciones clínicas, inmutabilidad de consultas y odontograma, apertura automática de la historia |
| CHECK | 12 restricciones | Valores permitidos de cargo, estado, superficie, sextante, código y reglas entre columnas |

## Puesta en marcha

En la VM, dentro de la carpeta del proyecto:

```bash
cp .env.example .env      # y editar las claves (solo letras y números) y el DOMINIO
docker compose up -d --build
docker compose ps         # db y app healthy, web Up
```

- Sitio: `https://clh-odontologia.northcentralus.cloudapp.azure.com`
- API: `https://clh-odontologia.northcentralus.cloudapp.azure.com/api`
- Documentación interactiva: `https://clh-odontologia.northcentralus.cloudapp.azure.com/docs`
- Guía para el front: [docs/FRONT.md](docs/FRONT.md) (publicación con Caddy y flujo de trabajo) y [docs/API.md](docs/API.md) (endpoints)

### Publicar cambios en la VM

La carpeta del proyecto en la VM es un clon de este repositorio. Los cambios entran a `main` por Pull Request y se publican con:

```bash
cd ~/proyecto-odontologia
git pull
docker compose up -d --build   # solo si cambió app/ o docker-compose.yml
docker compose restart web     # solo si cambió proxy/Caddyfile
```

Los cambios en `front/` se ven de inmediato, sin reiniciar nada.

### Recrear la base desde los scripts

Los scripts de `db/init` solo se ejecutan con el volumen vacío. Para reconstruir la base desde cero (borra todos los datos):

```bash
docker compose down -v
docker compose up -d
```

### Respaldo

```bash
docker compose exec -T db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --routines --triggers odontologia' > ~/backups/odontologia_$(date +%F).sql
```

## Notas

- Todos los datos de prueba son ficticios.
- El personal (odontólogos y recepción) inicia sesión con correo y contraseña; la sesión se guarda en la tabla `credencial`. Mientras `AUTH_OBLIGATORIA=false`, la API no la exige en los demás endpoints.
- Equipo: proyecto final de Bases de Datos, Universidad del Norte.
