-- =====================================================================
-- 03_procedures.sql — Procedimientos almacenados de odontologia (MySQL 8.0)
--
-- Ambos usan una transacción: o se guarda todo, o no se guarda nada.
-- Si un trigger rechaza un paso (SIGNAL SQLSTATE '45000'), el manejador
-- hace ROLLBACK y RESIGNAL, así el mensaje del trigger llega intacto a
-- quien llamó el procedimiento (Workbench o la API).
-- Requiere 02_functions.sql (usa fn_odontologo_asignado).
-- =====================================================================
USE odontologia;

DROP PROCEDURE IF EXISTS sp_registrar_paciente;
DROP PROCEDURE IF EXISTS sp_iniciar_tratamiento;

DELIMITER $$

-- ---------------------------------------------------------------------
-- sp_registrar_paciente
-- Registra un paciente completo en una sola transacción:
--   1. usuario (datos personales)
--   2. paciente  -> el trigger paciente_ai abre la historia clínica
--   3. antecedentes y alergias en la historia clínica (opcionales)
--   4. asignación del odontólogo -> el trigger asignacion_bi valida
--      que el empleado sea odontólogo (opcional)
-- Si algo falla, no queda ningún registro a medias.
-- Ejemplo:
--   CALL sp_registrar_paciente('Ana Ruiz', NULL, 'Calle 1', '3001234567', 1, NULL, NULL, @id);
--   SELECT @id;
-- ---------------------------------------------------------------------
CREATE PROCEDURE sp_registrar_paciente(
  IN  p_nombre          VARCHAR(60),
  IN  p_correo          VARCHAR(100),
  IN  p_direccion       VARCHAR(100),
  IN  p_numero_telefono VARCHAR(10),
  IN  p_id_odontologo   INT,
  IN  p_antecedentes    TEXT,
  IN  p_alergias        VARCHAR(255),
  OUT p_id_paciente     INT
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  INSERT INTO usuario (nombre, correo, direccion, numero_telefono)
  VALUES (p_nombre, p_correo, p_direccion, p_numero_telefono);
  SET p_id_paciente = LAST_INSERT_ID();

  -- El trigger paciente_ai crea la historia clínica
  INSERT INTO paciente (id_paciente) VALUES (p_id_paciente);

  IF p_antecedentes IS NOT NULL OR p_alergias IS NOT NULL THEN
    UPDATE historia_clinica
       SET antecedentes = p_antecedentes,
           alergias     = p_alergias
     WHERE id_paciente = p_id_paciente;
  END IF;

  -- El trigger asignacion_bi valida que el empleado sea odontólogo
  IF p_id_odontologo IS NOT NULL THEN
    INSERT INTO asignacion_paciente (id_paciente, id_empleado)
    VALUES (p_id_paciente, p_id_odontologo);
  END IF;

  COMMIT;
END$$

-- ---------------------------------------------------------------------
-- sp_iniciar_tratamiento
-- Registra un tratamiento con el odontólogo asignado al paciente
-- (fn_odontologo_asignado). Si el tratamiento arranca en 'proceso',
-- en la misma transacción registra su consulta de apertura.
-- Si el trigger de consultas rechaza la apertura (por ejemplo, fecha
-- futura), tampoco queda el tratamiento.
-- p_motivo_consulta es opcional: si es NULL se usa
-- 'Inicio de tratamiento: <nombre del tratamiento>'.
-- Ejemplo:
--   CALL sp_iniciar_tratamiento(4, 7, CURRENT_DATE, 'proceso', NULL, @id);
--   SELECT @id;
-- ---------------------------------------------------------------------
CREATE PROCEDURE sp_iniciar_tratamiento(
  IN  p_id_paciente              INT,
  IN  p_id_tratamiento           INT,
  IN  p_fecha_inicio             DATE,
  IN  p_estado                   VARCHAR(20),
  IN  p_motivo_consulta          VARCHAR(150),
  OUT p_id_tratamiento_paciente  INT
)
BEGIN
  DECLARE v_odontologo INT;
  DECLARE v_estado VARCHAR(20) DEFAULT COALESCE(p_estado, 'pendiente');

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF v_estado NOT IN ('pendiente', 'proceso', 'finalizado', 'abandonado', 'suspendido') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'estado invalido: use pendiente, proceso, finalizado, abandonado o suspendido';
  END IF;

  SET v_odontologo = fn_odontologo_asignado(p_id_paciente);
  IF v_odontologo IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'el paciente no tiene un odontologo asignado';
  END IF;

  START TRANSACTION;

  -- El trigger tratamiento_bi valida odontólogo y tratamientos repetidos
  INSERT INTO tratamiento (id_paciente, id_tratamiento, id_odontologo, fecha_de_inicio, estado)
  VALUES (p_id_paciente, p_id_tratamiento, v_odontologo, p_fecha_inicio, v_estado);
  SET p_id_tratamiento_paciente = LAST_INSERT_ID();

  -- Consulta de apertura (el trigger consulta_bi valida fecha y tratamiento)
  IF v_estado = 'proceso' THEN
    INSERT INTO consulta (id_odontologo, id_paciente, id_tratamiento_paciente, motivo, fecha)
    VALUES (
      v_odontologo,
      p_id_paciente,
      p_id_tratamiento_paciente,
      COALESCE(p_motivo_consulta,
               CONCAT('Inicio de tratamiento: ',
                      (SELECT tratamiento FROM lista_tratamiento WHERE id_tratamiento = p_id_tratamiento))),
      p_fecha_inicio
    );
  END IF;

  COMMIT;
END$$

DELIMITER ;
