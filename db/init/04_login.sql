-- =====================================================================
-- 04_login.sql — Inicio de sesión del personal (MySQL 8.0)
--
-- Tabla credencial: el correo de acceso, el hash de la contraseña y la
-- sesión activa de cada empleado. Cada empleado tiene una sola sesión:
-- al iniciar sesión de nuevo, la anterior deja de ser válida.
-- Vista sesiones_personal: estado de la sesión de cada empleado.
-- Función fn_sesion_valida: dice a qué empleado pertenece una sesión
-- válida; la API la usa para revisar cada petición.
-- Una sesión dura 8 horas desde sesion_inicio.
-- =====================================================================
USE odontologia;

-- ---------------------------------------------------------------------
-- Tabla credencial
--   contrasena_hash:   hash scrypt de la contraseña (lo genera la API);
--                      la contraseña nunca se guarda tal cual.
--   sesion_token_hash: SHA-256 del código de la sesión activa, o NULL si
--                      no hay sesión. El código solo lo conoce el front.
--   sesion_inicio:     fecha y hora del último inicio de sesión.
-- Si se elimina el empleado, su credencial se elimina con él.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS credencial (
  id_empleado       INT          NOT NULL,
  correo            VARCHAR(100) NOT NULL,
  contrasena_hash   VARCHAR(255) NOT NULL,
  sesion_token_hash CHAR(64)     NULL DEFAULT NULL,
  sesion_inicio     DATETIME     NULL DEFAULT NULL,
  PRIMARY KEY (id_empleado),
  UNIQUE INDEX correo_UNIQUE (correo),
  UNIQUE INDEX sesion_token_UNIQUE (sesion_token_hash),
  CONSTRAINT credencial_ibfk_1
    FOREIGN KEY (id_empleado)
    REFERENCES empleado (id_empleado)
    ON DELETE CASCADE,
  CONSTRAINT credencial_chk_1 CHECK (correo LIKE '%_@_%._%'))
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;

-- Una versión anterior de la tabla no tenía las columnas de sesión:
-- si faltan, se agregan; si ya están, esta parte no hace nada.
SET @faltan_columnas = (SELECT COUNT(*) = 0
                          FROM information_schema.COLUMNS
                         WHERE TABLE_SCHEMA = 'odontologia'
                           AND TABLE_NAME = 'credencial'
                           AND COLUMN_NAME = 'sesion_token_hash');
SET @sql = IF(@faltan_columnas,
  'ALTER TABLE credencial
     ADD COLUMN sesion_token_hash CHAR(64) NULL DEFAULT NULL,
     ADD COLUMN sesion_inicio DATETIME NULL DEFAULT NULL,
     ADD UNIQUE INDEX sesion_token_UNIQUE (sesion_token_hash)',
  'DO 0');
PREPARE agregar_columnas FROM @sql;
EXECUTE agregar_columnas;
DEALLOCATE PREPARE agregar_columnas;

-- ---------------------------------------------------------------------
-- Vista sesiones_personal (combina credencial, empleado y usuario)
-- estado: 'activa'     -> hay sesión y no han pasado 8 horas
--         'vencida'    -> hay sesión pero ya pasaron las 8 horas
--         'sin sesion' -> nunca inició sesión o la cerró
-- Ejemplo: SELECT * FROM sesiones_personal;
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW sesiones_personal AS
SELECT c.id_empleado,
       u.nombre,
       e.cargo,
       c.correo,
       c.sesion_inicio,
       c.sesion_inicio + INTERVAL 8 HOUR AS sesion_expira,
       CASE
         WHEN c.sesion_token_hash IS NULL THEN 'sin sesion'
         WHEN c.sesion_inicio + INTERVAL 8 HOUR > NOW() THEN 'activa'
         ELSE 'vencida'
       END AS estado
  FROM credencial c
  JOIN empleado e ON e.id_empleado = c.id_empleado
  JOIN usuario  u ON u.id = c.id_empleado;

-- ---------------------------------------------------------------------
-- fn_sesion_valida
-- Recibe el código de sesión que envía el front y devuelve el id del
-- empleado dueño de esa sesión si está activa (menos de 8 horas).
-- Devuelve NULL si el código no existe, ya se cerró o venció.
-- Compara el SHA-256 del código con el hash guardado: el código como
-- tal nunca queda en la base.
-- Ejemplo: SELECT fn_sesion_valida('codigo-de-sesion');
-- ---------------------------------------------------------------------
DROP FUNCTION IF EXISTS fn_sesion_valida;

DELIMITER $$

CREATE FUNCTION fn_sesion_valida(p_token VARCHAR(128))
RETURNS INT
READS SQL DATA
BEGIN
  RETURN (SELECT id_empleado
            FROM credencial
           WHERE sesion_token_hash = SHA2(p_token, 256)
             AND sesion_inicio + INTERVAL 8 HOUR > NOW());
END$$

DELIMITER ;
