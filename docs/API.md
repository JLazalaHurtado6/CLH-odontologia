# Guía de la API para el equipo del front — CLH Odontología

Esta guía explica cómo consumir la API desde el front. La API es el **único** punto de acceso a los datos: el front nunca se conecta a MySQL.

| | URL |
|---|---|
| Sitio (front) | `https://clh-odontologia.northcentralus.cloudapp.azure.com` |
| Base de la API | `https://clh-odontologia.northcentralus.cloudapp.azure.com/api` |
| Documentación interactiva (probar cada endpoint) | `https://clh-odontologia.northcentralus.cloudapp.azure.com/docs` |
| Documentación de lectura | `https://clh-odontologia.northcentralus.cloudapp.azure.com/redoc` |

Todo va por **HTTPS**. Si en Azure se eligió otra etiqueta de nombre DNS, el dominio cambia: usen el valor de `DOMINIO` del `.env`.

## Dónde va el front

El front se publica en la misma VM, en la carpeta **`front/`** del proyecto. El contenedor `web` (Caddy) sirve esos archivos en la raíz del sitio y envía `/api` y `/docs` a la API.

- **HTML, CSS y JS:** copien sus archivos en `front/`, con `index.html` como página de inicio.
- **Framework (React, Vue, Vite…):** generen la versión de producción (`npm run build`) y copien el contenido de la carpeta resultante (`dist/` o `build/`) en `front/`.
- Como el front y la API comparten dominio, desde el front se llama a la API con rutas relativas: `fetch('/api/pacientes')`. No hay problemas de CORS ni de HTTPS.
- Mientras desarrollan en sus computadores (por ejemplo, con Live Server), usen la URL completa `https://clh-odontologia.northcentralus.cloudapp.azure.com/api`. La API tiene CORS habilitado para eso.
- Para publicar cambios, se copia la carpeta a la VM. No hace falta reiniciar nada: Caddy sirve los archivos nuevos de inmediato.

En `/docs` cada endpoint tiene el botón **Try it out**, que permite enviar peticiones reales y ver la respuesta. Es la forma más rápida de entender qué devuelve cada uno.

## Convenciones

- Todo se envía y se recibe en **JSON**. En las peticiones con cuerpo hay que enviar el encabezado `Content-Type: application/json`.
- Las fechas van como texto `AAAA-MM-DD`, por ejemplo `"2026-12-01"`.
- Un campo opcional que no se quiere enviar se omite o se manda como `null`.
- Los ids son números enteros.
- La API tiene CORS habilitado, así que también se puede llamar desde otro origen (por ejemplo `http://localhost:5500` durante el desarrollo).

## Errores

Cuando algo falla, la respuesta trae un código HTTP de error y un JSON con `detail`, el mensaje para mostrar al usuario.

| Código | Cuándo | Cuerpo |
|---|---|---|
| 400 | Un **trigger** o procedimiento rechazó la operación | `{"detail": "la fecha de la consulta no puede ser futura", "origen": "trigger"}` |
| 400 | Se violó una restricción CHECK o una llave foránea | `{"detail": "Un valor no cumple una restricción CHECK de la base de datos.", "origen": "mysql", "mysql": "..."}` |
| 401 | Falta iniciar sesión, la sesión venció o se cerró | `{"detail": "La sesión no es válida o ya venció. Inicie sesión de nuevo."}` |
| 404 | El registro no existe | `{"detail": "Paciente no encontrado."}` |
| 409 | Registro duplicado, o no se puede borrar porque otros dependen de él | `{"detail": "Ya existe un registro con esos datos.", "origen": "mysql"}` |
| 422 | El JSON no cumple el formato (campo faltante, tipo o valor no permitido) | `{"detail": [{"loc": ["body", "numero_telefono"], "msg": "String should match pattern ..."}]}` |
| 503 | La API no se puede conectar con la base de datos | `{"detail": "No hay conexión con la base de datos.", "origen": "conexion"}` |

Los mensajes con `"origen": "trigger"` son reglas clínicas de la base de datos. Conviene mostrarlos tal cual: son claros para el usuario.

### Función base sugerida para el front

```javascript
// Publicado en la VM (carpeta front/): '/api'. Desarrollando en otro equipo: 'https://clh-odontologia.northcentralus.cloudapp.azure.com/api'
const API = '/api';

async function api(ruta, { metodo = 'GET', cuerpo } = {}) {
  const opciones = { method: metodo, headers: {} };
  const token = sessionStorage.getItem('token');   // lo guarda el inicio de sesión
  if (token) opciones.headers['Authorization'] = `Bearer ${token}`;
  if (cuerpo !== undefined) {
    opciones.headers['Content-Type'] = 'application/json';
    opciones.body = JSON.stringify(cuerpo);
  }
  const respuesta = await fetch(API + ruta, opciones);
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    let mensaje = datos?.detail ?? `Error ${respuesta.status}`;
    if (Array.isArray(mensaje)) {            // error 422 de validación
      mensaje = mensaje.map((e) => `${e.loc.at(-1)}: ${e.msg}`).join(' · ');
    }
    if (respuesta.status === 401) sessionStorage.removeItem('token');  // sesión vencida o cerrada
    const error = new Error(mensaje);
    error.origen = datos?.origen;            // 'trigger', 'mysql' o 'conexion'
    error.status = respuesta.status;
    throw error;
  }
  return datos;
}

// Ejemplos
const pacientes = await api('/pacientes?buscar=juan');
const nuevo = await api('/pacientes', { metodo: 'POST', cuerpo: { nombre: 'Ana Ruiz', numero_telefono: '3001234567', id_odontologo: 1 } });
```

## Inicio de sesión

Solo el personal inicia sesión: odontólogos y recepción. Cada empleado con acceso tiene una fila en la tabla `credencial`, con su correo de acceso, el hash de su contraseña y su sesión activa. Cada empleado tiene **una sola sesión**: si inicia sesión en otro equipo, la anterior se cierra.

| Método | Ruta | Para qué |
|---|---|---|
| POST | `/api/auth/login` | Iniciar sesión. Devuelve el código de sesión y los datos del empleado |
| GET | `/api/auth/yo` | Datos de la sesión actual (sirve para comprobar si sigue activa) |
| POST | `/api/auth/logout` | Cerrar la sesión |
| PUT | `/api/auth/contrasena` | Cambiar la contraseña propia: `{ "contrasena_actual": "...", "contrasena_nueva": "mínimo 8 caracteres" }` |

`POST /api/auth/login`:

```json
{ "correo": "laura.martinez@clinica.example", "contrasena": "la contraseña" }
```

Respuesta (200):

```json
{
  "token": "Jx8p2...",
  "tipo": "bearer",
  "expira": "2026-12-03T08:15:00",
  "empleado": { "id_empleado": 1, "nombre": "Laura Martínez", "cargo": "odontologo", "correo": "laura.martinez@clinica.example" }
}
```

Si el correo no existe o la contraseña no coincide, responde 401 con `"Correo o contraseña incorrectos."`. El mensaje es el mismo en los dos casos a propósito, para no revelar qué correos están registrados.

Formulario de inicio de sesión en el front:

```javascript
async function iniciarSesion(correo, contrasena) {
  const datos = await api('/auth/login', { metodo: 'POST', cuerpo: { correo, contrasena } });
  sessionStorage.setItem('token', datos.token);                       // la función api() lo envía desde ahora
  sessionStorage.setItem('empleado', JSON.stringify(datos.empleado)); // nombre y cargo para mostrar en pantalla
  return datos.empleado;
}

async function cerrarSesion() {
  await api('/auth/logout', { metodo: 'POST' }).catch(() => {});
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('empleado');
}
```

- La sesión dura 8 horas desde que se inicia. Después, o si se cerró, la API responde 401 y hay que volver a iniciar sesión.
- `sessionStorage` se borra al cerrar la pestaña. Si prefieren que la sesión siga abierta entre pestañas, usen `localStorage`.
- Mientras `AUTH_OBLIGATORIA=false`, la API no exige sesión en los demás endpoints, así que lo que ya funciona sigue igual. Con `true`, todos los endpoints salvo `/api/salud` y `/api/auth/login` responden 401 sin sesión.
- En Swagger (`/docs`), el botón **Authorize** permite pegar el código de sesión para probar.
- En MySQL, `SELECT * FROM sesiones_personal;` muestra quién tiene sesión activa, vencida o ninguna, y `SELECT fn_sesion_valida('<código>');` dice a qué empleado pertenece un código de sesión válido.

## Valores permitidos

Son los mismos que exigen las restricciones CHECK de la base. `GET /api/catalogos` también los devuelve, para llenar listas desplegables.

| Campo | Valores |
|---|---|
| `cargo` (empleado) | `odontologo`, `recepcion`, `administrador` |
| `estado` (tratamiento) | `pendiente`, `proceso`, `finalizado`, `abandonado`, `suspendido` |
| `superficie` (odontograma) | `O` oclusal, `M` mesial, `D` distal, `V` vestibular, `L` lingual/palatino |
| `diente` | Numeración FDI: 11–18, 21–28, 31–38, 41–48 (permanentes) y 51–55, 61–65, 71–75, 81–85 (temporales) |
| `sextante` | 1 a 6 |
| `codigo` (periodontograma) | 0 a 4. Obligatorio, salvo que `sin_dientes` sea `true`, en cuyo caso va `null` |
| `numero_telefono` | Solo dígitos, de 7 a 10 |
| `frecuencia_control_dias` | Mayor que 0, o `null` |

## Endpoints

### Sistema y catálogos

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/api/salud` | Comprobar la conexión. Devuelve versión de MySQL, hora y base |
| GET | `/api/catalogos` | Condiciones, tratamientos, dientes, odontólogos, cargos, estados y superficies |
| GET | `/api/catalogos/tratamientos` | Listar el catálogo de tratamientos |
| POST | `/api/catalogos/tratamientos` | Agregar un tipo de tratamiento |
| PUT | `/api/catalogos/tratamientos/{id_tratamiento}` | Modificar un tipo de tratamiento |
| DELETE | `/api/catalogos/tratamientos/{id_tratamiento}` | Eliminarlo (409 si algún paciente lo usa) |

Cuerpo de POST y PUT del catálogo:

```json
{ "tratamiento": "ortodoncia", "frecuencia_control_dias": 30 }
```

### Personal

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/api/empleados` | Listar empleados. Filtro opcional: `?cargo=odontologo` |
| GET | `/api/empleados/{id_empleado}` | Obtener un empleado |
| POST | `/api/empleados` | Registrar empleado |
| PUT | `/api/empleados/{id_empleado}` | Actualizar datos y cargo (409 si deja de ser odontólogo y tiene pacientes asignados) |
| DELETE | `/api/empleados/{id_empleado}` | Eliminar (409 si tiene pacientes, tratamientos o consultas) |

Cuerpo de POST y PUT:

```json
{
  "nombre": "Laura Martínez",
  "numero_telefono": "3001112233",
  "correo": "laura.martinez@clinica.example",
  "direccion": "Cra 51B # 80-58",
  "cargo": "odontologo"
}
```

### Pacientes

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/api/pacientes` | Listar pacientes. Búsqueda opcional por nombre o teléfono: `?buscar=juan` |
| GET | `/api/pacientes/{id_paciente}` | Ficha: datos, odontólogo asignado e historia clínica |
| POST | `/api/pacientes` | Registrar paciente con **sp_registrar_paciente** |
| PUT | `/api/pacientes/{id_paciente}` | Actualizar datos personales |
| PUT | `/api/pacientes/{id_paciente}/historia` | Actualizar antecedentes y alergias |
| PUT | `/api/pacientes/{id_paciente}/asignacion` | Asignar o cambiar el odontólogo |
| DELETE | `/api/pacientes/{id_paciente}/asignacion` | Quitar el odontólogo asignado |

`POST /api/pacientes` crea en una sola transacción el usuario, el paciente, la historia clínica (la abre el trigger `paciente_ai`) y la asignación. Si el odontólogo no es válido, no se crea nada. Solo `nombre` y `numero_telefono` son obligatorios.

```json
{
  "nombre": "Ana Ruiz",
  "numero_telefono": "3001234567",
  "correo": "ana.ruiz@correo.example",
  "direccion": "Calle 1 # 2-3",
  "id_odontologo": 1,
  "antecedentes": "Hipertensión controlada",
  "alergias": "Penicilina"
}
```

Respuesta (201): `{ "id_paciente": 8 }`

Respuesta de `GET /api/pacientes/4`:

```json
{
  "id_paciente": 4,
  "nombre": "JuanPinere",
  "correo": "juanpinere@correo.example",
  "direccion": "Calle 76 # 52-30",
  "numero_telefono": "3104445566",
  "id_odontologo": 1,
  "odontologo": "Laura Martínez",
  "id_historia": 1,
  "fecha_apertura": "2026-12-01",
  "antecedentes": "Hipertensión controlada",
  "alergias": "Penicilina"
}
```

`PUT /api/pacientes/{id}` recibe `nombre`, `numero_telefono`, `correo` y `direccion`. `PUT /historia` recibe `antecedentes` y `alergias`. `PUT /asignacion` recibe `{ "id_odontologo": 2 }`.

### Vistas

| Método | Ruta | Vista de MySQL |
|---|---|---|
| GET | `/api/vistas/registrados` | `pacientes_registrados` |
| GET | `/api/vistas/activos` | `pacientes_activos` (tratamiento en proceso) |
| GET | `/api/vistas/pendientes` | `pacientes_pendientes` (tratamiento pendiente) |
| GET | `/api/vistas/abandonaron` | `pacientes_abandonaron` (tratamiento abandonado) |

Cada una devuelve una lista de objetos con las columnas de la vista.

### Tratamientos y controles

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/api/pacientes/{id_paciente}/tratamientos` | Tratamientos del paciente, con `proximo_control` (función **fn_proximo_control**) |
| POST | `/api/tratamientos` | Iniciar tratamiento con **sp_iniciar_tratamiento** |
| PATCH | `/api/tratamientos/{id_tratamiento_paciente}` | Cambiar el estado: `{ "estado": "finalizado" }` |
| GET | `/api/controles?dias=30` | Controles vencidos o dentro de los próximos N días de todos los tratamientos en proceso |

`POST /api/tratamientos` usa siempre el odontólogo asignado al paciente (función **fn_odontologo_asignado**). Si `estado` es `proceso`, en la misma transacción registra la consulta de apertura.

```json
{
  "id_paciente": 7,
  "id_tratamiento": 7,
  "fecha_de_inicio": "2026-12-01",
  "estado": "proceso",
  "motivo_consulta": "Valoración y plan de tratamiento"
}
```

Respuesta (201): `{ "id_tratamiento_paciente": 5 }`

Un elemento de `GET /api/controles`:

```json
{
  "id_tratamiento_paciente": 1,
  "id_paciente": 4,
  "paciente": "JuanPinere",
  "numero_telefono": "3104445566",
  "correo": "juanpinere@correo.example",
  "tratamiento": "ortodoncia",
  "odontologo": "Laura Martínez",
  "proximo_control": "2026-11-01",
  "dias_restantes": -30,
  "vencido": true
}
```

### Consultas

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/api/pacientes/{id_paciente}/consultas` | Consultas del paciente, con conteo de registros de odontograma y periodontograma |
| POST | `/api/consultas` | Registrar consulta (odontólogo asignado vía **fn_odontologo_asignado**) |
| DELETE | `/api/consultas/{id_consulta}` | Siempre falla: el trigger `consulta_bd` impide borrar consultas (sirve para la demo) |

```json
{
  "id_paciente": 4,
  "motivo": "Control mensual de ortodoncia",
  "fecha": "2026-12-01",
  "id_tratamiento_paciente": 1
}
```

`id_tratamiento_paciente` es opcional: se omite en una consulta general. Si se envía, el tratamiento debe ser del paciente y estar en `proceso`.

### Odontograma

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/api/pacientes/{id_paciente}/odontograma` | Historial de registros y estado actual de cada diente |
| POST | `/api/odontograma` | Registrar una condición en un diente |

```json
{ "id_consulta": 2, "diente": 24, "superficie": "O", "id_condicion": 1 }
```

Si la condición aplica al diente completo (por ejemplo `ausente`, `corona`, `implante`), `superficie` va `null`. Los ids de condición salen de `GET /api/catalogos`.

La respuesta del GET trae `estado_actual`, que es lo que conviene dibujar:

```json
{
  "registros": [ { "id_histograma": 1, "id_consulta": 1, "fecha": "2026-08-03", "diente": 16, "superficie": "O", "id_condicion": 1, "condicion": "caries", "aplica_a": "superficie" } ],
  "estado_actual": [
    { "diente": 16, "completo": null, "superficies": { "O": "obturacion" } },
    { "diente": 36, "completo": "ausente", "superficies": {} }
  ]
}
```

### Periodontograma

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/api/consultas/{id_consulta}/periodontograma` | Sextantes registrados en una consulta |
| POST | `/api/consultas/{id_consulta}/periodontograma` | Registrar los sextantes, todos en una transacción |

```json
[
  { "sextante": 1, "codigo": 1, "sin_dientes": false, "hallazgo_especial": false },
  { "sextante": 2, "codigo": null, "sin_dientes": true, "hallazgo_especial": false },
  { "sextante": 3, "codigo": 2, "sin_dientes": false, "hallazgo_especial": true }
]
```

Cada consulta admite un registro por sextante. Repetir un sextante ya registrado devuelve 409.

## Reglas que aplica la base de datos

El front no necesita validar estas reglas, pero conviene conocerlas para mostrar bien los mensajes:

| Regla | Dónde vive | Mensaje |
|---|---|---|
| Solo se asignan pacientes a odontólogos | triggers `asignacion_bi` / `asignacion_bu` | solo se pueden asignar pacientes a odontologos |
| El tratamiento y la consulta deben usar el odontólogo asignado | triggers `tratamiento_bi`, `consulta_bi` | el odontologo no es el asignado a este paciente |
| No repetir un tratamiento pendiente o en proceso | triggers `tratamiento_bi` / `tratamiento_bu` | el paciente ya tiene este tratamiento pendiente o en proceso |
| Un tratamiento finalizado no se modifica | trigger `tratamiento_bu` | un tratamiento finalizado no se puede modificar |
| Consultas no futuras ni anteriores al inicio del tratamiento | trigger `consulta_bi` | la fecha de la consulta no puede ser futura |
| Consultas y odontograma no se modifican ni se borran | triggers `consulta_bu/bd`, `histograma_bu/bd` | las consultas no se pueden eliminar |
| Superficie obligatoria o prohibida según la condición | trigger `histograma_bi` | esta condicion requiere indicar la superficie |
| Un diente ausente solo admite "ausente" o "implante" | trigger `histograma_bi` | el diente esta registrado como ausente |
| La historia clínica se abre sola al registrar un paciente | trigger `paciente_ai` | — |

## Datos de prueba

| id | Persona | Rol | Para probar |
|---|---|---|---|
| 1 | Laura Martínez | odontólogo | — |
| 2 | Carlos Pérez | odontólogo | — |
| 3 | Ana Gómez | recepción | asignarle un paciente debe fallar |
| 4 | JuanPinere | paciente de Laura | ortodoncia en proceso (control vencido), limpieza finalizada, diente 36 ausente, periodontograma completo |
| 5 | Jeronimo | paciente de Carlos | limpieza pendiente |
| 6 | Gabriel | paciente de Laura | endodoncia abandonada |
| 7 | Ihhael | paciente de Carlos | sin tratamientos |
