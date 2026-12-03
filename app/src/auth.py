"""Inicio de sesión del personal.

- Las credenciales están en la tabla `credencial`: correo, hash de la
  contraseña y la sesión activa de cada empleado (una sola por empleado).
- Las contraseñas se guardan con scrypt (librería estándar de Python): cada
  una lleva su propia sal aleatoria y nunca se guarda el texto original.
- Al iniciar sesión, la API genera un código de sesión aleatorio. En la base
  se guarda su SHA-256 (columna sesion_token_hash) y la hora de inicio; el
  código como tal solo lo recibe el front.
- El front envía el código en cada petición con el encabezado
  `Authorization: Bearer <código>`. La función de MySQL fn_sesion_valida
  decide si la sesión sigue activa (dura 8 horas).
- AUTH_OBLIGATORIA=true hace que la API exija sesión en todos los endpoints,
  salvo /api/salud y /api/auth/login. Con false (valor por defecto) la sesión
  es opcional y el resto de la API responde igual que antes.
"""
import base64
import hashlib
import hmac
import os
import secrets
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from .db import transaccion

AUTH_OBLIGATORIA = os.getenv("AUTH_OBLIGATORIA", "false").strip().lower() in {"1", "true", "si", "sí"}
RUTAS_PUBLICAS = {"/", "/api/salud", "/api/auth/login"}

router = APIRouter(prefix="/api/auth", tags=["Inicio de sesión"])
bearer = HTTPBearer(auto_error=False)  # agrega el botón "Authorize" en Swagger


# ---------------------------------------------------------------------
# Contraseñas: hash con scrypt
# Formato guardado: scrypt$N$r$p$sal$hash (sal y hash en base64)
# ---------------------------------------------------------------------
SCRYPT_N, SCRYPT_R, SCRYPT_P = 2 ** 14, 8, 1


def _b64(datos: bytes) -> str:
    return base64.b64encode(datos).decode()


def hashear_contrasena(contrasena: str) -> str:
    sal = secrets.token_bytes(16)
    clave = hashlib.scrypt(contrasena.encode(), salt=sal, n=SCRYPT_N, r=SCRYPT_R, p=SCRYPT_P, dklen=32)
    return f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${_b64(sal)}${_b64(clave)}"


def verificar_contrasena(contrasena: str, guardado: str) -> bool:
    try:
        algoritmo, n, r, p, sal, clave = guardado.split("$")
        if algoritmo != "scrypt":
            return False
        esperada = base64.b64decode(clave)
        calculada = hashlib.scrypt(contrasena.encode(), salt=base64.b64decode(sal),
                                   n=int(n), r=int(r), p=int(p), dklen=len(esperada))
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(calculada, esperada)


# Se usa cuando el correo no existe, para que la respuesta tarde lo mismo
# y no revele qué correos están registrados.
_HASH_FICTICIO = hashear_contrasena(secrets.token_urlsafe(16))


# ---------------------------------------------------------------------
# Sesión
# ---------------------------------------------------------------------
CONSULTA_SESION = """
    SELECT s.id_empleado, s.nombre, s.cargo, s.correo, s.sesion_inicio, s.sesion_expira
    FROM sesiones_personal s
    WHERE s.id_empleado = fn_sesion_valida(%s)
"""


def validar_sesion(credenciales: Optional[HTTPAuthorizationCredentials]) -> dict:
    """Devuelve los datos del empleado dueño de la sesión, o responde 401."""
    if credenciales is None or credenciales.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Debe iniciar sesión.",
                            headers={"WWW-Authenticate": "Bearer"})
    with transaccion() as cur:
        cur.execute(CONSULTA_SESION, (credenciales.credentials,))
        sesion = cur.fetchone()
    if not sesion:
        raise HTTPException(status_code=401, detail="La sesión no es válida o ya venció. Inicie sesión de nuevo.",
                            headers={"WWW-Authenticate": "Bearer"})
    return sesion


def exigir_sesion(request: Request, credenciales: Optional[HTTPAuthorizationCredentials] = Depends(bearer)):
    """Dependencia global de la API: solo actúa si AUTH_OBLIGATORIA está activa."""
    if not AUTH_OBLIGATORIA or request.url.path in RUTAS_PUBLICAS:
        return None
    return validar_sesion(credenciales)


# ---------------------------------------------------------------------
# Modelos
# ---------------------------------------------------------------------
class LoginIn(BaseModel):
    correo: str = Field(max_length=100, examples=["laura.martinez@clinica.example"])
    contrasena: str = Field(min_length=1, max_length=128, examples=["********"])


class CambioContrasenaIn(BaseModel):
    contrasena_actual: str = Field(min_length=1, max_length=128)
    contrasena_nueva: str = Field(min_length=8, max_length=128, description="Mínimo 8 caracteres")


# ---------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------
@router.post("/login", summary="Iniciar sesión con correo y contraseña")
def login(datos: LoginIn):
    correo = datos.correo.strip().lower()
    with transaccion() as cur:
        cur.execute("SELECT id_empleado, contrasena_hash FROM credencial WHERE correo = %s", (correo,))
        fila = cur.fetchone()
        guardado = fila["contrasena_hash"] if fila else _HASH_FICTICIO
        if not verificar_contrasena(datos.contrasena, guardado) or not fila:
            raise HTTPException(status_code=401, detail="Correo o contraseña incorrectos.")

        # Nueva sesión: reemplaza la anterior del mismo empleado
        token = secrets.token_urlsafe(32)
        cur.execute("UPDATE credencial SET sesion_token_hash = SHA2(%s, 256), sesion_inicio = NOW() "
                    "WHERE id_empleado = %s", (token, fila["id_empleado"]))
        cur.execute("SELECT id_empleado, nombre, cargo, correo, sesion_inicio, sesion_expira "
                    "FROM sesiones_personal WHERE id_empleado = %s", (fila["id_empleado"],))
        sesion = cur.fetchone()
    return {
        "token": token,
        "tipo": "bearer",
        "expira": sesion["sesion_expira"],
        "empleado": {k: sesion[k] for k in ("id_empleado", "nombre", "cargo", "correo")},
    }


@router.get("/yo", summary="Datos de la sesión actual (sirve para comprobar si sigue activa)")
def yo(credenciales: Optional[HTTPAuthorizationCredentials] = Depends(bearer)):
    return validar_sesion(credenciales)


@router.post("/logout", summary="Cerrar la sesión actual")
def logout(credenciales: Optional[HTTPAuthorizationCredentials] = Depends(bearer)):
    sesion = validar_sesion(credenciales)
    with transaccion() as cur:
        cur.execute("UPDATE credencial SET sesion_token_hash = NULL WHERE id_empleado = %s",
                    (sesion["id_empleado"],))
    return {"ok": True}


@router.put("/contrasena", summary="Cambiar la contraseña propia (pide la actual)")
def cambiar_contrasena(datos: CambioContrasenaIn,
                       credenciales: Optional[HTTPAuthorizationCredentials] = Depends(bearer)):
    sesion = validar_sesion(credenciales)
    with transaccion() as cur:
        cur.execute("SELECT contrasena_hash FROM credencial WHERE id_empleado = %s", (sesion["id_empleado"],))
        fila = cur.fetchone()
        if not fila or not verificar_contrasena(datos.contrasena_actual, fila["contrasena_hash"]):
            raise HTTPException(status_code=400, detail="La contraseña actual no es correcta.")
        if datos.contrasena_nueva == datos.contrasena_actual:
            raise HTTPException(status_code=400, detail="La contraseña nueva debe ser distinta de la actual.")
        cur.execute("UPDATE credencial SET contrasena_hash = %s WHERE id_empleado = %s",
                    (hashear_contrasena(datos.contrasena_nueva), sesion["id_empleado"]))
    return {"ok": True}
