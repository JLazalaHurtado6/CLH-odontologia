-- =====================================================================
-- Pruebas de funciones y procedimientos (para ejecutar en Workbench)
--
-- Ejecuten UNA SENTENCIA A LA VEZ: pongan el cursor sobre la línea y
-- presionen Ctrl + Enter. Algunas pruebas deben FALLAR a propósito
-- (las marcadas con "DEBE FALLAR"), y si se ejecuta todo junto Workbench
-- se detiene en el primer error.
--
-- Requisito: tener cargados los datos de prueba (seed). Verifiquen:
-- =====================================================================
USE odontologia;

SELECT COUNT(*) AS pacientes FROM paciente;            -- debe ser 4 o más
SELECT * FROM empleado;                                 -- 1 y 2 odontologo, 3 recepcion

-- ---------------------------------------------------------------------
-- 1. Funciones
-- ---------------------------------------------------------------------
SELECT fn_odontologo_asignado(4)   AS odontologo_de_juanpinere;    -- 1
SELECT fn_odontologo_asignado(999) AS paciente_inexistente;   -- NULL

SELECT t.id_tratamiento_paciente, lt.tratamiento, t.estado,
       fn_proximo_control(t.id_tratamiento_paciente) AS proximo_control
  FROM tratamiento t
  JOIN lista_tratamiento lt ON lt.id_tratamiento = t.id_tratamiento;
-- Solo la ortodoncia de JuanPinere (en proceso) tiene próximo control:
-- su última consulta (hace 60 días) + 30 días = hace 30 días, es decir,
-- un control vencido (justo el caso que serviría para un recordatorio).

-- ---------------------------------------------------------------------
-- 2. sp_registrar_paciente: caso correcto
-- ---------------------------------------------------------------------
CALL sp_registrar_paciente('Paciente Prueba', 'prueba@correo.example', 'Calle 1 # 2-3',
                           '3009998877', 1, 'Ninguno', 'Ninguna', @id_prueba);
SELECT @id_prueba AS id_paciente_nuevo;
SELECT * FROM historia_clinica   WHERE id_paciente = @id_prueba;   -- la creó el trigger
SELECT * FROM asignacion_paciente WHERE id_paciente = @id_prueba;  -- odontólogo 1

-- ---------------------------------------------------------------------
-- 3. sp_registrar_paciente: rollback cuando un trigger rechaza
-- ---------------------------------------------------------------------
SELECT COUNT(*) INTO @usuarios_antes FROM usuario;
-- DEBE FALLAR: se asigna a la recepcionista (id 3) y el trigger lo impide
CALL sp_registrar_paciente('No Debe Quedar', NULL, NULL, '3001231234', 3, NULL, NULL, @id_malo);
SELECT COUNT(*) - @usuarios_antes AS usuarios_nuevos FROM usuario; -- debe dar 0: hubo ROLLBACK

-- ---------------------------------------------------------------------
-- 4. sp_iniciar_tratamiento: caso correcto (crea tratamiento + consulta)
-- ---------------------------------------------------------------------
CALL sp_iniciar_tratamiento(@id_prueba, 7, CURRENT_DATE, 'proceso', NULL, @trat_prueba);
SELECT @trat_prueba AS id_tratamiento_nuevo,
       fn_proximo_control(@trat_prueba) AS proximo_control;        -- hoy + 180 días
SELECT * FROM consulta WHERE id_tratamiento_paciente = @trat_prueba; -- consulta de apertura

-- ---------------------------------------------------------------------
-- 5. sp_iniciar_tratamiento: rollback cuando la consulta es rechazada
-- ---------------------------------------------------------------------
-- DEBE FALLAR: inicia en proceso con fecha futura; el trigger consulta_bi
-- rechaza la consulta de apertura y tampoco queda el tratamiento
CALL sp_iniciar_tratamiento(@id_prueba, 2, CURRENT_DATE + INTERVAL 5 DAY, 'proceso', NULL, @trat_malo);
SELECT COUNT(*) AS tratamientos_del_paciente_prueba
  FROM tratamiento WHERE id_paciente = @id_prueba;                -- debe seguir en 1

-- DEBE FALLAR: el paciente 999 no existe, así que no tiene odontólogo asignado
CALL sp_iniciar_tratamiento(999, 1, CURRENT_DATE, 'pendiente', NULL, @trat_malo2);

-- ---------------------------------------------------------------------
-- 6. Rutinas creadas en la base
-- ---------------------------------------------------------------------
SELECT ROUTINE_NAME, ROUTINE_TYPE, DEFINER
  FROM information_schema.ROUTINES
 WHERE ROUTINE_SCHEMA = 'odontologia';

-- Nota: los datos de prueba (Paciente Prueba y su tratamiento) quedan en la
-- base. Se limpian al recrear la base en el paso de la VM (down -v / up -d).
