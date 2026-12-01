-- =====================================================================
-- 02_functions.sql — Funciones de la base odontologia (MySQL 8.0)
--
-- Se pueden ejecutar en Workbench (conexión con el usuario root) o
-- dejar en db/init para que Docker las cree al iniciar la base.
-- Se declaran READS SQL DATA porque MySQL 8.0 tiene el binlog activo
-- y sin esa característica rechaza el CREATE FUNCTION (error 1418).
-- =====================================================================
USE odontologia;

DROP FUNCTION IF EXISTS fn_odontologo_asignado;
DROP FUNCTION IF EXISTS fn_proximo_control;

DELIMITER $$

-- ---------------------------------------------------------------------
-- fn_odontologo_asignado
-- Devuelve el id del odontólogo asignado a un paciente, o NULL si no
-- tiene. La usan los procedimientos y la API para registrar
-- tratamientos y consultas siempre con el odontólogo correcto.
-- Ejemplo: SELECT fn_odontologo_asignado(4);
-- ---------------------------------------------------------------------
CREATE FUNCTION fn_odontologo_asignado(p_id_paciente INT)
RETURNS INT
READS SQL DATA
BEGIN
  RETURN (SELECT id_empleado
            FROM asignacion_paciente
           WHERE id_paciente = p_id_paciente);
END$$

-- ---------------------------------------------------------------------
-- fn_proximo_control
-- Calcula la fecha del próximo control de un tratamiento:
--   (última consulta del tratamiento, o su fecha de inicio si aún no
--    tiene consultas) + frecuencia_control_dias del catálogo.
-- Devuelve NULL si el tratamiento no está en 'proceso' o si su tipo
-- no tiene frecuencia de control. Base para los recordatorios.
-- Ejemplo: SELECT fn_proximo_control(1);
-- ---------------------------------------------------------------------
CREATE FUNCTION fn_proximo_control(p_id_tratamiento_paciente INT)
RETURNS DATE
READS SQL DATA
BEGIN
  DECLARE v_estado VARCHAR(20);
  DECLARE v_inicio DATE;
  DECLARE v_frecuencia INT;
  DECLARE v_ultima DATE;

  SET v_estado = (SELECT estado
                    FROM tratamiento
                   WHERE id_tratamiento_paciente = p_id_tratamiento_paciente);
  IF v_estado IS NULL OR v_estado <> 'proceso' THEN
    RETURN NULL;
  END IF;

  SET v_frecuencia = (SELECT lt.frecuencia_control_dias
                        FROM tratamiento t
                        JOIN lista_tratamiento lt ON lt.id_tratamiento = t.id_tratamiento
                       WHERE t.id_tratamiento_paciente = p_id_tratamiento_paciente);
  IF v_frecuencia IS NULL THEN
    RETURN NULL;
  END IF;

  SET v_inicio = (SELECT fecha_de_inicio
                    FROM tratamiento
                   WHERE id_tratamiento_paciente = p_id_tratamiento_paciente);
  SET v_ultima = (SELECT MAX(fecha)
                    FROM consulta
                   WHERE id_tratamiento_paciente = p_id_tratamiento_paciente);

  RETURN DATE_ADD(COALESCE(v_ultima, v_inicio), INTERVAL v_frecuencia DAY);
END$$

DELIMITER ;
