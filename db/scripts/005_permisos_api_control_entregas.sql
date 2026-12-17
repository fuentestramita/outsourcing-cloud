-- 005: otorga al rol rol_api_tramita EXECUTE sobre el SP del listado Control de entregas (solo consulta). Requiere 001.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spu_SEL_ControlesEntregas TO rol_api_tramita;
