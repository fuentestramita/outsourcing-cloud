-- 003: otorga al rol rol_api_tramita EXECUTE sobre los SP del módulo Propuestas (listar, guardar y eliminar). Requiere 001.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spu_SEL_PropuestasServicios TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spu_INS_Propuesta TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spu_DEL_Propuesta TO rol_api_tramita;
