-- =====================================================================
-- 06_seed.sql — Datos de demostración (todos FICTICIOS)
-- Base: odontologia (MySQL 8.0)
--
-- Respeta el orden que exigen los triggers:
--   catálogos -> usuario -> empleado -> paciente (el trigger crea la
--   historia clínica) -> asignación -> tratamiento -> consulta ->
--   histograma (odontograma) / periodontograma
--
-- Las fechas son relativas a CURRENT_DATE para que los triggers de
-- "fecha futura" y "consulta anterior al tratamiento" nunca fallen,
-- sin importar el día en que se ejecute.
--
-- Se ejecuta UNA sola vez sobre una base recién creada.
-- =====================================================================

SET NAMES utf8mb4;
USE odontologia;

START TRANSACTION;

-- ---------------------------------------------------------------------
-- 1. Catálogo de dientes (numeración FDI)
--    estado_diente se usa para distinguir permanentes y temporales
-- ---------------------------------------------------------------------
INSERT INTO dientes (diente, estado_diente) VALUES
  (11,'permanente'),(12,'permanente'),(13,'permanente'),(14,'permanente'),
  (15,'permanente'),(16,'permanente'),(17,'permanente'),(18,'permanente'),
  (21,'permanente'),(22,'permanente'),(23,'permanente'),(24,'permanente'),
  (25,'permanente'),(26,'permanente'),(27,'permanente'),(28,'permanente'),
  (31,'permanente'),(32,'permanente'),(33,'permanente'),(34,'permanente'),
  (35,'permanente'),(36,'permanente'),(37,'permanente'),(38,'permanente'),
  (41,'permanente'),(42,'permanente'),(43,'permanente'),(44,'permanente'),
  (45,'permanente'),(46,'permanente'),(47,'permanente'),(48,'permanente'),
  (51,'temporal'),(52,'temporal'),(53,'temporal'),(54,'temporal'),(55,'temporal'),
  (61,'temporal'),(62,'temporal'),(63,'temporal'),(64,'temporal'),(65,'temporal'),
  (71,'temporal'),(72,'temporal'),(73,'temporal'),(74,'temporal'),(75,'temporal'),
  (81,'temporal'),(82,'temporal'),(83,'temporal'),(84,'temporal'),(85,'temporal');

-- ---------------------------------------------------------------------
-- 2. Catálogo de condiciones del odontograma
--    aplica_a = 'superficie' -> exige superficie (O, M, D, V, L)
--    aplica_a = 'diente'     -> el diente completo, sin superficie
--    'ausente' e 'implante' los usa el trigger histograma_bi
-- ---------------------------------------------------------------------
INSERT INTO condicion (id_condicion, condicion, aplica_a) VALUES
  (1,'caries','superficie'),
  (2,'obturacion','superficie'),
  (3,'sellante','superficie'),
  (4,'fractura','superficie'),
  (5,'ausente','diente'),
  (6,'implante','diente'),
  (7,'corona','diente'),
  (8,'endodoncia','diente'),
  (9,'extraccion indicada','diente'),
  (10,'sano','diente');

-- ---------------------------------------------------------------------
-- 3. Catálogo de tratamientos (frecuencia de control en días)
-- ---------------------------------------------------------------------
INSERT INTO lista_tratamiento (id_tratamiento, tratamiento, frecuencia_control_dias) VALUES
  (1,'ortodoncia',30),
  (2,'limpieza',180),
  (3,'endodoncia',7),
  (4,'periodoncia',90),
  (5,'blanqueamiento',NULL),
  (6,'implante dental',30),
  (7,'control general',180),
  (8,'extraccion',NULL);

-- ---------------------------------------------------------------------
-- 4. Usuarios: 3 empleados (ids 1-3) y 4 pacientes (ids 4-7)
-- ---------------------------------------------------------------------
INSERT INTO usuario (id, nombre, correo, direccion, numero_telefono) VALUES
  (1,'Laura Martínez','laura.martinez@clinica.example','Cra 51B # 80-58','3001112233'),
  (2,'Carlos Pérez','carlos.perez@clinica.example','Calle 72 # 45-10','3002223344'),
  (3,'Ana Gómez','ana.gomez@clinica.example','Calle 84 # 50-21','3003334455'),
  (4,'JuanPinere','juanpinere@correo.example','Calle 76 # 52-30','3104445566'),
  (5,'Jeronimo','jeronimo@correo.example','Cra 46 # 70-15','3115556677'),
  (6,'Gabriel','gabriel@correo.example','Calle 98 # 52-115','3126667788'),
  (7,'Ihhael',NULL,'Cra 38 # 74-90','3137778899');

-- ---------------------------------------------------------------------
-- 5. Empleados (CHECK empleado_chk_1: odontologo, recepcion o administrador;
--    el trigger de asignación exige cargo = 'odontologo')
-- ---------------------------------------------------------------------
INSERT INTO empleado (id_empleado, cargo) VALUES
  (1,'odontologo'),
  (2,'odontologo'),
  (3,'recepcion');

-- ---------------------------------------------------------------------
-- 6. Pacientes. NO se inserta historia_clinica: la crea el trigger
--    paciente_ai. Después se completan antecedentes y alergias.
-- ---------------------------------------------------------------------
INSERT INTO paciente (id_paciente) VALUES (4),(5),(6),(7);

UPDATE historia_clinica SET antecedentes = 'Hipertensión controlada', alergias = 'Penicilina' WHERE id_paciente = 4;
UPDATE historia_clinica SET antecedentes = 'Sin antecedentes relevantes', alergias = NULL WHERE id_paciente = 5;
UPDATE historia_clinica SET antecedentes = 'Bruxismo nocturno', alergias = 'Látex' WHERE id_paciente = 6;

-- ---------------------------------------------------------------------
-- 7. Asignación paciente -> odontólogo
-- ---------------------------------------------------------------------
INSERT INTO asignacion_paciente (id_paciente, id_empleado) VALUES
  (4,1),(5,2),(6,1),(7,2);

-- ---------------------------------------------------------------------
-- 8. Tratamientos (estados: pendiente, proceso, finalizado, abandonado)
-- ---------------------------------------------------------------------
INSERT INTO tratamiento (id_tratamiento_paciente, id_paciente, id_tratamiento, id_odontologo, fecha_de_inicio, estado) VALUES
  (1,4,1,1, CURRENT_DATE - INTERVAL 120 DAY,'proceso'),     -- JuanPinere: ortodoncia en proceso
  (2,4,2,1, CURRENT_DATE - INTERVAL 300 DAY,'finalizado'),  -- JuanPinere: limpieza finalizada
  (3,5,2,2, CURRENT_DATE,'pendiente'),                       -- Jeronimo: limpieza pendiente
  (4,6,3,1, CURRENT_DATE - INTERVAL 200 DAY,'abandonado');  -- Gabriel: endodoncia abandonada

-- ---------------------------------------------------------------------
-- 9. Consultas (no pueden ser futuras ni anteriores al tratamiento)
-- ---------------------------------------------------------------------
INSERT INTO consulta (id_consulta, id_odontologo, id_paciente, id_tratamiento_paciente, motivo, fecha) VALUES
  (1,1,4,1,'Inicio de ortodoncia: instalación de brackets', CURRENT_DATE - INTERVAL 120 DAY),
  (2,1,4,1,'Control mensual de ortodoncia', CURRENT_DATE - INTERVAL 60 DAY),
  (3,2,5,NULL,'Valoración inicial', CURRENT_DATE - INTERVAL 5 DAY),
  (4,1,6,NULL,'Dolor en molar inferior izquierdo', CURRENT_DATE - INTERVAL 200 DAY);

-- ---------------------------------------------------------------------
-- 10. Odontograma (tabla histograma)
--     Superficies: O oclusal, M mesial, D distal, V vestibular, L lingual/palatino
-- ---------------------------------------------------------------------
INSERT INTO histograma (id_consulta, diente, superficie, id_condicion) VALUES
  (1,16,'O',1),   -- JuanPinere: caries oclusal en 16
  (1,26,'M',2),   -- JuanPinere: obturación mesial en 26
  (1,36,NULL,5),  -- JuanPinere: 36 ausente
  (2,16,'O',2),   -- JuanPinere: la caries del 16 ya se obturó
  (3,46,'O',3),   -- Jeronimo: sellante oclusal en 46
  (3,11,'M',1),   -- Jeronimo: caries mesial en 11
  (4,36,NULL,8);  -- Gabriel: endodoncia en 36

-- ---------------------------------------------------------------------
-- 11. Periodontograma (examen por sextantes, códigos 0 a 4)
-- ---------------------------------------------------------------------
INSERT INTO periodontograma (id_consulta, sextante, codigo, sin_dientes, hallazgo_especial) VALUES
  (1,1,1,0,0),
  (1,2,0,0,0),
  (1,3,2,0,0),
  (1,4,3,0,1),
  (1,5,1,0,0),
  (1,6,2,0,0);

COMMIT;
