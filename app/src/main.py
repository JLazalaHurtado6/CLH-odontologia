"""API REST de CLH Odontología.

Contenedor de aplicación del proyecto final de Bases de Datos. Expone los
datos de la base MySQL (contenedor `db`) para que el front los consuma.

- Documentación interactiva (Swagger): /docs
- Documentación de lectura (ReDoc):    /redoc
- Todas las rutas de datos empiezan por /api

La lógica de negocio vive en la base de datos y la API la consume:
- Procedimientos: sp_registrar_paciente, sp_iniciar_tratamiento
- Funciones:      fn_odontologo_asignado, fn_proximo_control
- Vistas:         pacientes_registrados, pacientes_activos,
                  pacientes_pendientes, pacientes_abandonaron
- Triggers y CHECK: validan cada operación. Cuando un trigger rechaza algo,
  la API responde 400 con {"detail": <mensaje del trigger>, "origen": "trigger"}.

Inicio de sesión del personal: auth.py (tabla credencial, vista
sesiones_personal y función fn_sesion_valida).
"""
import os
from datetime import date
from enum import Enum
from typing import List, Literal, Optional

import pymysql
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse
from pydantic import BaseModel, Field, field_validator, model_validator

from .auth import exigir_sesion
from .auth import router as router_auth
from .db import transaccion

app = FastAPI(
    title="API CLH Odontología",
    version="2.1.0",
    description=(
        "API REST del proyecto final de Bases de Datos (Uninorte). Gestiona pacientes, "
        "historias clínicas, tratamientos, consultas, odontograma y periodontograma sobre "
        "MySQL 8.0 en Docker. Las reglas clínicas las aplican los triggers, las restricciones "
        "CHECK, los procedimientos y las funciones de la base de datos. El personal inicia "
        "sesión en /api/auth/login y envía el código de sesión con el botón Authorize."
    ),
    # Con AUTH_OBLIGATORIA=true exige sesión en todos los endpoints (ver auth.py)
    dependencies=[Depends(exigir_sesion)],
)

# ---------------------------------------------------------------------
# CORS: permite que el front (servido desde otro origen) llame a la API.
# CORS_ORIGINS en el .env: "*" (cualquiera) o una lista separada por comas,
# por ejemplo: http://localhost:5500,http://20.98.44.131:8080
# ---------------------------------------------------------------------
origenes = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origenes,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router_auth)

# Valores permitidos (iguales a las restricciones CHECK de la base)
Cargo = Literal["odontologo", "recepcion", "administrador"]
Estado = Literal["pendiente", "proceso", "finalizado", "abandonado", "suspendido"]


class CargoFiltro(str, Enum):
    odontologo = "odontologo"
    recepcion = "recepcion"
    administrador = "administrador"


class Vista(str, Enum):
    registrados = "registrados"
    activos = "activos"
    pendientes = "pendientes"
    abandonaron = "abandonaron"


# =====================================================================
# Modelos de entrada (validan el JSON antes de llegar a MySQL)
# =====================================================================
class DatosPersona(BaseModel):
    nombre: str = Field(min_length=1, max_length=60, examples=["Ana Ruiz"])
    numero_telefono: str = Field(pattern=r"^\d{7,10}$", description="Solo dígitos, de 7 a 10",
                                 examples=["3001234567"])
    correo: Optional[str] = Field(default=None, max_length=100, examples=["ana.ruiz@correo.example"])
    direccion: Optional[str] = Field(default=None, max_length=100, examples=["Calle 1 # 2-3"])


class PacienteIn(DatosPersona):
    id_odontologo: Optional[int] = Field(default=None, description="Empleado con cargo odontologo",
                                         examples=[1])
    antecedentes: Optional[str] = Field(default=None, examples=["Hipertensión controlada"])
    alergias: Optional[str] = Field(default=None, max_length=255, examples=["Penicilina"])


class EmpleadoIn(DatosPersona):
    cargo: Cargo = Field(examples=["odontologo"])


class HistoriaIn(BaseModel):
    antecedentes: Optional[str] = None
    alergias: Optional[str] = Field(default=None, max_length=255)


class AsignacionIn(BaseModel):
    id_odontologo: int = Field(examples=[1])


class TratamientoIn(BaseModel):
    id_paciente: int = Field(examples=[7])
    id_tratamiento: int = Field(description="id del catálogo lista_tratamiento", examples=[7])
    fecha_de_inicio: date = Field(examples=["2026-12-01"])
    estado: Estado = "pendiente"
    motivo_consulta: Optional[str] = Field(
        default=None, max_length=150,
        description="Solo si estado = 'proceso': motivo de la consulta de apertura. "
                    "Si se omite: 'Inicio de tratamiento: <tratamiento>'",
    )


class EstadoIn(BaseModel):
    estado: Estado = Field(examples=["finalizado"])


class ConsultaIn(BaseModel):
    id_paciente: int = Field(examples=[4])
    motivo: str = Field(min_length=1, max_length=150, examples=["Control mensual de ortodoncia"])
    fecha: date = Field(examples=["2026-12-01"])
    id_tratamiento_paciente: Optional[int] = Field(
        default=None, description="Tratamiento en estado 'proceso' al que pertenece la consulta", examples=[1])


class OdontogramaIn(BaseModel):
    id_consulta: int = Field(examples=[2])
    diente: int = Field(ge=11, le=85, description="Numeración FDI", examples=[24])
    superficie: Optional[str] = Field(
        default=None, description="O, M, D, V o L. Obligatoria si la condición aplica a 'superficie'; "
                                  "nula si aplica al 'diente' completo", examples=["O"])
    id_condicion: int = Field(examples=[1])

    @field_validator("superficie")
    @classmethod
    def normalizar_superficie(cls, valor):
        if valor is None or valor.strip() == "":
            return None
        valor = valor.strip().upper()
        if valor not in {"O", "M", "D", "V", "L"}:
            raise ValueError("la superficie debe ser O, M, D, V o L")
        return valor


class SextanteIn(BaseModel):
    sextante: int = Field(ge=1, le=6)
    codigo: Optional[int] = Field(default=None, ge=0, le=4)
    sin_dientes: bool = False
    hallazgo_especial: bool = False

    @model_validator(mode="after")
    def codigo_segun_sin_dientes(self):
        # Igual al CHECK periodontograma_chk_3
        if self.sin_dientes and self.codigo is not None:
            raise ValueError("si sin_dientes es true, codigo debe ser null")
        if not self.sin_dientes and self.codigo is None:
            raise ValueError("codigo es obligatorio (0 a 4) salvo que sin_dientes sea true")
        return self


class TratamientoCatalogoIn(BaseModel):
    tratamiento: str = Field(min_length=1, max_length=50, examples=["ortodoncia"])
    frecuencia_control_dias: Optional[int] = Field(default=None, gt=0, examples=[30])


# =====================================================================
# Errores de MySQL -> respuestas claras para el front
# =====================================================================
ERRORES_MYSQL = {
    1048: (400, "Falta un dato obligatorio."),
    1062: (409, "Ya existe un registro con esos datos."),
    1406: (400, "Un valor es demasiado largo para su campo."),
    1451: (409, "No se puede eliminar: otros registros dependen de este."),
    1452: (400, "Referencia inválida: el registro relacionado no existe."),
    3819: (400, "Un valor no cumple una restricción CHECK de la base de datos."),
}
ERRORES_CONEXION = {1045, 1049, 2003, 2005, 2006, 2013}


@app.exception_handler(pymysql.MySQLError)
async def manejar_error_mysql(request: Request, exc: pymysql.MySQLError):
    codigo = exc.args[0] if exc.args and isinstance(exc.args[0], int) else None
    detalle_mysql = exc.args[1] if len(exc.args) > 1 else str(exc)

    if codigo == 1644:  # SIGNAL SQLSTATE '45000' de un trigger o procedimiento
        return JSONResponse(status_code=400,
                            content={"detail": detalle_mysql, "origen": "trigger", "codigo_mysql": codigo})
    if codigo in ERRORES_CONEXION:
        return JSONResponse(status_code=503,
                            content={"detail": "No hay conexión con la base de datos.", "origen": "conexion",
                                     "codigo_mysql": codigo, "mysql": detalle_mysql})
    estado, mensaje = ERRORES_MYSQL.get(codigo, (500, "Error de la base de datos."))
    return JSONResponse(status_code=estado,
                        content={"detail": mensaje, "origen": "mysql", "codigo_mysql": codigo,
                                 "mysql": detalle_mysql})


def vacio_a_nulo(valor: Optional[str]) -> Optional[str]:
    if valor is None:
        return None
    valor = valor.strip()
    return valor or None


def no_encontrado(mensaje: str):
    raise HTTPException(status_code=404, detail=mensaje)


# =====================================================================
# Sistema
# =====================================================================
@app.get("/", include_in_schema=False)
def inicio():
    return RedirectResponse(url="/docs")


@app.get("/api/salud", tags=["Sistema"], summary="Estado de la conexión con MySQL")
def salud():
    with transaccion() as cur:
        cur.execute("SELECT VERSION() AS version, NOW() AS hora, DATABASE() AS base")
        return cur.fetchone()


# =====================================================================
# Catálogos
# =====================================================================
@app.get("/api/catalogos", tags=["Catálogos"],
         summary="Todos los catálogos para llenar listas desplegables")
def catalogos():
    with transaccion() as cur:
        cur.execute("SELECT id_condicion, condicion, aplica_a FROM condicion ORDER BY id_condicion")
        condiciones = cur.fetchall()
        cur.execute("SELECT id_tratamiento, tratamiento, frecuencia_control_dias "
                    "FROM lista_tratamiento ORDER BY tratamiento")
        tratamientos = cur.fetchall()
        cur.execute("SELECT diente, estado_diente FROM dientes ORDER BY diente")
        dientes = cur.fetchall()
        cur.execute("""SELECT e.id_empleado, u.nombre
                       FROM empleado e JOIN usuario u ON u.id = e.id_empleado
                       WHERE e.cargo = 'odontologo' ORDER BY u.nombre""")
        odontologos = cur.fetchall()
    return {
        "condiciones": condiciones,
        "tratamientos": tratamientos,
        "dientes": dientes,
        "odontologos": odontologos,
        "cargos": ["odontologo", "recepcion", "administrador"],
        "estados_tratamiento": ["pendiente", "proceso", "finalizado", "abandonado", "suspendido"],
        "superficies": {"O": "oclusal", "M": "mesial", "D": "distal", "V": "vestibular", "L": "lingual/palatino"},
    }


@app.get("/api/catalogos/tratamientos", tags=["Catálogos"], summary="Listar el catálogo de tratamientos")
def listar_catalogo_tratamientos():
    with transaccion() as cur:
        cur.execute("SELECT id_tratamiento, tratamiento, frecuencia_control_dias "
                    "FROM lista_tratamiento ORDER BY tratamiento")
        return cur.fetchall()


@app.post("/api/catalogos/tratamientos", tags=["Catálogos"], status_code=201,
          summary="Agregar un tipo de tratamiento al catálogo")
def crear_catalogo_tratamiento(datos: TratamientoCatalogoIn):
    with transaccion() as cur:
        cur.execute("INSERT INTO lista_tratamiento (tratamiento, frecuencia_control_dias) VALUES (%s, %s)",
                    (datos.tratamiento.strip().lower(), datos.frecuencia_control_dias))
        return {"id_tratamiento": cur.lastrowid}


@app.put("/api/catalogos/tratamientos/{id_tratamiento}", tags=["Catálogos"],
         summary="Modificar un tipo de tratamiento del catálogo")
def actualizar_catalogo_tratamiento(id_tratamiento: int, datos: TratamientoCatalogoIn):
    with transaccion() as cur:
        cur.execute("SELECT 1 FROM lista_tratamiento WHERE id_tratamiento = %s", (id_tratamiento,))
        if not cur.fetchone():
            no_encontrado("Tratamiento no encontrado en el catálogo.")
        cur.execute("UPDATE lista_tratamiento SET tratamiento = %s, frecuencia_control_dias = %s "
                    "WHERE id_tratamiento = %s",
                    (datos.tratamiento.strip().lower(), datos.frecuencia_control_dias, id_tratamiento))
    return {"ok": True}


@app.delete("/api/catalogos/tratamientos/{id_tratamiento}", tags=["Catálogos"],
            summary="Eliminar un tipo de tratamiento (solo si ningún paciente lo usa)")
def eliminar_catalogo_tratamiento(id_tratamiento: int):
    with transaccion() as cur:
        cur.execute("DELETE FROM lista_tratamiento WHERE id_tratamiento = %s", (id_tratamiento,))
        if cur.rowcount == 0:
            no_encontrado("Tratamiento no encontrado en el catálogo.")
    return {"eliminado": id_tratamiento}


# =====================================================================
# Personal (empleados)
# =====================================================================
CONSULTA_EMPLEADOS = """
    SELECT e.id_empleado, u.nombre, u.correo, u.direccion, u.numero_telefono, e.cargo,
           (SELECT COUNT(*) FROM asignacion_paciente a WHERE a.id_empleado = e.id_empleado) AS pacientes_asignados
    FROM empleado e JOIN usuario u ON u.id = e.id_empleado
"""


@app.get("/api/empleados", tags=["Personal"], summary="Listar empleados (filtro opcional por cargo)")
def listar_empleados(cargo: Optional[CargoFiltro] = None):
    with transaccion() as cur:
        if cargo:
            cur.execute(CONSULTA_EMPLEADOS + " WHERE e.cargo = %s ORDER BY u.nombre", (cargo.value,))
        else:
            cur.execute(CONSULTA_EMPLEADOS + " ORDER BY e.cargo, u.nombre")
        return cur.fetchall()


@app.get("/api/empleados/{id_empleado}", tags=["Personal"], summary="Obtener un empleado")
def obtener_empleado(id_empleado: int):
    with transaccion() as cur:
        cur.execute(CONSULTA_EMPLEADOS + " WHERE e.id_empleado = %s", (id_empleado,))
        fila = cur.fetchone()
    if not fila:
        no_encontrado("Empleado no encontrado.")
    return fila


@app.post("/api/empleados", tags=["Personal"], status_code=201, summary="Registrar empleado")
def crear_empleado(datos: EmpleadoIn):
    with transaccion() as cur:
        cur.execute("INSERT INTO usuario (nombre, correo, direccion, numero_telefono) VALUES (%s, %s, %s, %s)",
                    (datos.nombre.strip(), vacio_a_nulo(datos.correo), vacio_a_nulo(datos.direccion),
                     datos.numero_telefono))
        id_empleado = cur.lastrowid
        cur.execute("INSERT INTO empleado (id_empleado, cargo) VALUES (%s, %s)", (id_empleado, datos.cargo))
    return {"id_empleado": id_empleado}


@app.put("/api/empleados/{id_empleado}", tags=["Personal"], summary="Actualizar datos y cargo de un empleado")
def actualizar_empleado(id_empleado: int, datos: EmpleadoIn):
    with transaccion() as cur:
        cur.execute("SELECT 1 FROM empleado WHERE id_empleado = %s", (id_empleado,))
        if not cur.fetchone():
            no_encontrado("Empleado no encontrado.")
        if datos.cargo != "odontologo":
            cur.execute("SELECT COUNT(*) AS n FROM asignacion_paciente WHERE id_empleado = %s", (id_empleado,))
            if cur.fetchone()["n"] > 0:
                raise HTTPException(status_code=409,
                                    detail="El empleado tiene pacientes asignados: reasígnelos antes de cambiar su cargo.")
        cur.execute("UPDATE usuario SET nombre = %s, correo = %s, direccion = %s, numero_telefono = %s "
                    "WHERE id = %s",
                    (datos.nombre.strip(), vacio_a_nulo(datos.correo), vacio_a_nulo(datos.direccion),
                     datos.numero_telefono, id_empleado))
        cur.execute("UPDATE empleado SET cargo = %s WHERE id_empleado = %s", (datos.cargo, id_empleado))
    return {"ok": True}


@app.delete("/api/empleados/{id_empleado}", tags=["Personal"],
            summary="Eliminar empleado (solo si no tiene pacientes, tratamientos ni consultas)")
def eliminar_empleado(id_empleado: int):
    with transaccion() as cur:
        cur.execute("DELETE FROM empleado WHERE id_empleado = %s", (id_empleado,))
        if cur.rowcount == 0:
            no_encontrado("Empleado no encontrado.")
        cur.execute("DELETE FROM usuario WHERE id = %s", (id_empleado,))
    return {"eliminado": id_empleado}


# =====================================================================
# Pacientes
# =====================================================================
CONSULTA_PACIENTES = """
    SELECT p.id_paciente, u.nombre, u.correo, u.direccion, u.numero_telefono,
           a.id_empleado AS id_odontologo, uo.nombre AS odontologo,
           hc.id_historia, hc.fecha_apertura, hc.antecedentes, hc.alergias
    FROM paciente p
    JOIN usuario u ON u.id = p.id_paciente
    LEFT JOIN asignacion_paciente a ON a.id_paciente = p.id_paciente
    LEFT JOIN usuario uo ON uo.id = a.id_empleado
    LEFT JOIN historia_clinica hc ON hc.id_paciente = p.id_paciente
"""


@app.get("/api/pacientes", tags=["Pacientes"], summary="Listar pacientes (búsqueda opcional por nombre o teléfono)")
def listar_pacientes(buscar: Optional[str] = Query(default=None, examples=["Juan"])):
    patron = f"%{buscar.strip()}%" if buscar and buscar.strip() else None
    with transaccion() as cur:
        cur.execute(CONSULTA_PACIENTES
                    + " WHERE %s IS NULL OR u.nombre LIKE %s OR u.numero_telefono LIKE %s ORDER BY u.nombre",
                    (patron, patron, patron))
        return cur.fetchall()


@app.get("/api/pacientes/{id_paciente}", tags=["Pacientes"],
         summary="Ficha del paciente: datos, odontólogo asignado e historia clínica")
def obtener_paciente(id_paciente: int):
    with transaccion() as cur:
        cur.execute(CONSULTA_PACIENTES + " WHERE p.id_paciente = %s", (id_paciente,))
        fila = cur.fetchone()
    if not fila:
        no_encontrado("Paciente no encontrado.")
    return fila


@app.post("/api/pacientes", tags=["Pacientes"], status_code=201,
          summary="Registrar paciente (procedimiento sp_registrar_paciente)")
def crear_paciente(datos: PacienteIn):
    """Llama a **sp_registrar_paciente**, que en una transacción crea el usuario y el paciente
    (el trigger `paciente_ai` abre la historia clínica), guarda antecedentes y alergias y asigna
    el odontólogo (el trigger `asignacion_bi` valida que sea odontólogo). Si algo falla, no queda nada."""
    with transaccion() as cur:
        cur.execute(
            "CALL sp_registrar_paciente(%s, %s, %s, %s, %s, %s, %s, @id_paciente)",
            (datos.nombre.strip(), vacio_a_nulo(datos.correo), vacio_a_nulo(datos.direccion),
             datos.numero_telefono, datos.id_odontologo, vacio_a_nulo(datos.antecedentes),
             vacio_a_nulo(datos.alergias)),
        )
        cur.execute("SELECT @id_paciente AS id_paciente")
        return cur.fetchone()


@app.put("/api/pacientes/{id_paciente}", tags=["Pacientes"], summary="Actualizar datos personales del paciente")
def actualizar_paciente(id_paciente: int, datos: DatosPersona):
    with transaccion() as cur:
        cur.execute("SELECT 1 FROM paciente WHERE id_paciente = %s", (id_paciente,))
        if not cur.fetchone():
            no_encontrado("Paciente no encontrado.")
        cur.execute("UPDATE usuario SET nombre = %s, correo = %s, direccion = %s, numero_telefono = %s "
                    "WHERE id = %s",
                    (datos.nombre.strip(), vacio_a_nulo(datos.correo), vacio_a_nulo(datos.direccion),
                     datos.numero_telefono, id_paciente))
    return {"ok": True}


@app.put("/api/pacientes/{id_paciente}/historia", tags=["Pacientes"],
         summary="Actualizar antecedentes y alergias de la historia clínica")
def actualizar_historia(id_paciente: int, datos: HistoriaIn):
    with transaccion() as cur:
        cur.execute("SELECT 1 FROM historia_clinica WHERE id_paciente = %s", (id_paciente,))
        if not cur.fetchone():
            no_encontrado("El paciente no tiene historia clínica.")
        cur.execute("UPDATE historia_clinica SET antecedentes = %s, alergias = %s WHERE id_paciente = %s",
                    (vacio_a_nulo(datos.antecedentes), vacio_a_nulo(datos.alergias), id_paciente))
    return {"ok": True}


@app.put("/api/pacientes/{id_paciente}/asignacion", tags=["Pacientes"],
         summary="Asignar o cambiar el odontólogo (triggers asignacion_bi / asignacion_bu)")
def asignar_odontologo(id_paciente: int, datos: AsignacionIn):
    with transaccion() as cur:
        cur.execute("SELECT 1 FROM paciente WHERE id_paciente = %s", (id_paciente,))
        if not cur.fetchone():
            no_encontrado("Paciente no encontrado.")
        cur.execute("SELECT id_empleado FROM asignacion_paciente WHERE id_paciente = %s", (id_paciente,))
        if cur.fetchone():
            cur.execute("UPDATE asignacion_paciente SET id_empleado = %s WHERE id_paciente = %s",
                        (datos.id_odontologo, id_paciente))
        else:
            cur.execute("INSERT INTO asignacion_paciente (id_paciente, id_empleado) VALUES (%s, %s)",
                        (id_paciente, datos.id_odontologo))
    return {"ok": True}


@app.delete("/api/pacientes/{id_paciente}/asignacion", tags=["Pacientes"],
            summary="Quitar el odontólogo asignado")
def quitar_asignacion(id_paciente: int):
    with transaccion() as cur:
        cur.execute("DELETE FROM asignacion_paciente WHERE id_paciente = %s", (id_paciente,))
        if cur.rowcount == 0:
            no_encontrado("El paciente no tiene odontólogo asignado.")
    return {"ok": True}


# =====================================================================
# Vistas
# =====================================================================
VISTAS = {
    "registrados": "pacientes_registrados",
    "activos": "pacientes_activos",
    "pendientes": "pacientes_pendientes",
    "abandonaron": "pacientes_abandonaron",
}


@app.get("/api/vistas/{nombre}", tags=["Vistas"],
         summary="Consultar una vista: registrados, activos, pendientes o abandonaron")
def consultar_vista(nombre: Vista):
    with transaccion() as cur:
        # El nombre sale de la lista VISTAS, nunca del texto del usuario: no hay inyección SQL
        cur.execute(f"SELECT * FROM {VISTAS[nombre.value]}")
        return cur.fetchall()


# =====================================================================
# Tratamientos
# =====================================================================
@app.get("/api/pacientes/{id_paciente}/tratamientos", tags=["Tratamientos"],
         summary="Tratamientos del paciente, con su próximo control (función fn_proximo_control)")
def listar_tratamientos(id_paciente: int):
    with transaccion() as cur:
        cur.execute(
            """SELECT t.id_tratamiento_paciente, t.id_tratamiento, lt.tratamiento, lt.frecuencia_control_dias,
                      t.id_odontologo, u.nombre AS odontologo, t.fecha_de_inicio, t.estado,
                      fn_proximo_control(t.id_tratamiento_paciente) AS proximo_control
               FROM tratamiento t
               JOIN lista_tratamiento lt ON lt.id_tratamiento = t.id_tratamiento
               JOIN usuario u ON u.id = t.id_odontologo
               WHERE t.id_paciente = %s
               ORDER BY t.fecha_de_inicio DESC, t.id_tratamiento_paciente DESC""",
            (id_paciente,),
        )
        return cur.fetchall()


@app.post("/api/tratamientos", tags=["Tratamientos"], status_code=201,
          summary="Iniciar tratamiento (procedimiento sp_iniciar_tratamiento)")
def crear_tratamiento(datos: TratamientoIn):
    """Llama a **sp_iniciar_tratamiento**, que usa `fn_odontologo_asignado` para el odontólogo.
    Si el estado es `proceso`, en la misma transacción registra la consulta de apertura.
    Si un trigger la rechaza (por ejemplo, fecha futura), tampoco queda el tratamiento."""
    with transaccion() as cur:
        cur.execute(
            "CALL sp_iniciar_tratamiento(%s, %s, %s, %s, %s, @id_tratamiento_paciente)",
            (datos.id_paciente, datos.id_tratamiento, datos.fecha_de_inicio, datos.estado,
             vacio_a_nulo(datos.motivo_consulta)),
        )
        cur.execute("SELECT @id_tratamiento_paciente AS id_tratamiento_paciente")
        return cur.fetchone()


@app.patch("/api/tratamientos/{id_tratamiento_paciente}", tags=["Tratamientos"],
           summary="Cambiar el estado (un tratamiento finalizado no se puede modificar)")
def cambiar_estado_tratamiento(id_tratamiento_paciente: int, datos: EstadoIn):
    with transaccion() as cur:
        cur.execute("SELECT 1 FROM tratamiento WHERE id_tratamiento_paciente = %s", (id_tratamiento_paciente,))
        if not cur.fetchone():
            no_encontrado("Tratamiento no encontrado.")
        cur.execute("UPDATE tratamiento SET estado = %s WHERE id_tratamiento_paciente = %s",
                    (datos.estado, id_tratamiento_paciente))
    return {"ok": True}


@app.get("/api/controles", tags=["Tratamientos"],
         summary="Controles próximos o vencidos de tratamientos en proceso (fn_proximo_control)")
def proximos_controles(dias: int = Query(default=30, ge=0, le=365,
                                         description="Incluye controles hasta dentro de N días (los vencidos siempre salen)")):
    with transaccion() as cur:
        cur.execute(
            """SELECT c.*, DATEDIFF(c.proximo_control, CURRENT_DATE) AS dias_restantes FROM (
                   SELECT t.id_tratamiento_paciente, t.id_paciente, u.nombre AS paciente,
                          u.numero_telefono, u.correo, lt.tratamiento, uo.nombre AS odontologo,
                          fn_proximo_control(t.id_tratamiento_paciente) AS proximo_control
                   FROM tratamiento t
                   JOIN usuario u  ON u.id  = t.id_paciente
                   JOIN usuario uo ON uo.id = t.id_odontologo
                   JOIN lista_tratamiento lt ON lt.id_tratamiento = t.id_tratamiento
                   WHERE t.estado = 'proceso'
               ) AS c
               WHERE c.proximo_control IS NOT NULL
                 AND c.proximo_control <= CURRENT_DATE + INTERVAL %s DAY
               ORDER BY c.proximo_control""",
            (dias,),
        )
        filas = cur.fetchall()
    for fila in filas:
        fila["vencido"] = fila["dias_restantes"] < 0
    return filas


# =====================================================================
# Consultas
# =====================================================================
@app.get("/api/pacientes/{id_paciente}/consultas", tags=["Consultas"], summary="Consultas del paciente")
def listar_consultas(id_paciente: int):
    with transaccion() as cur:
        cur.execute(
            """SELECT c.id_consulta, c.fecha, c.motivo, c.id_odontologo, u.nombre AS odontologo,
                      c.id_tratamiento_paciente, lt.tratamiento,
                      (SELECT COUNT(*) FROM histograma h WHERE h.id_consulta = c.id_consulta) AS registros_odontograma,
                      (SELECT COUNT(*) FROM periodontograma pe WHERE pe.id_consulta = c.id_consulta) AS sextantes_periodontograma
               FROM consulta c
               JOIN usuario u ON u.id = c.id_odontologo
               LEFT JOIN tratamiento t ON t.id_tratamiento_paciente = c.id_tratamiento_paciente
               LEFT JOIN lista_tratamiento lt ON lt.id_tratamiento = t.id_tratamiento
               WHERE c.id_paciente = %s
               ORDER BY c.fecha DESC, c.id_consulta DESC""",
            (id_paciente,),
        )
        return cur.fetchall()


@app.post("/api/consultas", tags=["Consultas"], status_code=201,
          summary="Registrar consulta (odontólogo con fn_odontologo_asignado; trigger consulta_bi)")
def crear_consulta(datos: ConsultaIn):
    with transaccion() as cur:
        cur.execute("SELECT fn_odontologo_asignado(%s) AS id_odontologo", (datos.id_paciente,))
        if cur.fetchone()["id_odontologo"] is None:
            raise HTTPException(status_code=400, detail="El paciente no tiene un odontólogo asignado.")
        cur.execute(
            """INSERT INTO consulta (id_odontologo, id_paciente, id_tratamiento_paciente, motivo, fecha)
               VALUES (fn_odontologo_asignado(%s), %s, %s, %s, %s)""",
            (datos.id_paciente, datos.id_paciente, datos.id_tratamiento_paciente, datos.motivo.strip(),
             datos.fecha),
        )
        return {"id_consulta": cur.lastrowid}


@app.delete("/api/consultas/{id_consulta}", tags=["Consultas"],
            summary="Intentar eliminar una consulta (el trigger consulta_bd lo impide)")
def eliminar_consulta(id_consulta: int):
    with transaccion() as cur:
        cur.execute("DELETE FROM consulta WHERE id_consulta = %s", (id_consulta,))
        if cur.rowcount == 0:
            no_encontrado("Consulta no encontrada.")
    return {"eliminada": id_consulta}


# =====================================================================
# Odontograma (tabla histograma)
# =====================================================================
def estado_actual_odontograma(registros):
    """Último estado de cada diente, recorriendo los registros en orden de fecha."""
    estado = {}
    for r in registros:
        diente = estado.setdefault(r["diente"], {"diente": r["diente"], "completo": None, "superficies": {}})
        if r["aplica_a"] == "diente":
            diente["completo"] = r["condicion"]
        elif r["superficie"]:
            diente["superficies"][r["superficie"].upper()] = r["condicion"]
    return sorted(estado.values(), key=lambda d: d["diente"])


@app.get("/api/pacientes/{id_paciente}/odontograma", tags=["Odontograma"],
         summary="Historial del odontograma y estado actual de cada diente")
def obtener_odontograma(id_paciente: int):
    with transaccion() as cur:
        cur.execute(
            """SELECT h.id_histograma, h.id_consulta, c.fecha, h.diente, h.superficie,
                      h.id_condicion, co.condicion, co.aplica_a
               FROM histograma h
               JOIN consulta c   ON c.id_consulta = h.id_consulta
               JOIN condicion co ON co.id_condicion = h.id_condicion
               WHERE c.id_paciente = %s
               ORDER BY c.fecha, h.id_histograma""",
            (id_paciente,),
        )
        registros = cur.fetchall()
    return {"registros": registros, "estado_actual": estado_actual_odontograma(registros)}


@app.post("/api/odontograma", tags=["Odontograma"], status_code=201,
          summary="Registrar una condición en un diente (trigger histograma_bi)")
def registrar_odontograma(datos: OdontogramaIn):
    with transaccion() as cur:
        cur.execute("INSERT INTO histograma (id_consulta, diente, superficie, id_condicion) VALUES (%s, %s, %s, %s)",
                    (datos.id_consulta, datos.diente, datos.superficie, datos.id_condicion))
        return {"id_histograma": cur.lastrowid}


# =====================================================================
# Periodontograma
# =====================================================================
@app.get("/api/consultas/{id_consulta}/periodontograma", tags=["Periodontograma"],
         summary="Periodontograma de una consulta (un registro por sextante)")
def obtener_periodontograma(id_consulta: int):
    with transaccion() as cur:
        cur.execute("""SELECT sextante, codigo, sin_dientes, hallazgo_especial
                       FROM periodontograma WHERE id_consulta = %s ORDER BY sextante""", (id_consulta,))
        return cur.fetchall()


@app.post("/api/consultas/{id_consulta}/periodontograma", tags=["Periodontograma"], status_code=201,
          summary="Registrar el periodontograma de una consulta (todos los sextantes en una transacción)")
def registrar_periodontograma(id_consulta: int, sextantes: List[SextanteIn]):
    if not sextantes:
        raise HTTPException(status_code=400, detail="Envíe al menos un sextante.")
    numeros = [s.sextante for s in sextantes]
    if len(numeros) != len(set(numeros)):
        raise HTTPException(status_code=400, detail="Hay sextantes repetidos.")
    with transaccion() as cur:
        cur.execute("SELECT 1 FROM consulta WHERE id_consulta = %s", (id_consulta,))
        if not cur.fetchone():
            no_encontrado("Consulta no encontrada.")
        for s in sextantes:
            cur.execute("""INSERT INTO periodontograma (id_consulta, sextante, codigo, sin_dientes, hallazgo_especial)
                           VALUES (%s, %s, %s, %s, %s)""",
                        (id_consulta, s.sextante, s.codigo, int(s.sin_dientes), int(s.hallazgo_especial)))
    return {"registrados": len(sextantes)}
