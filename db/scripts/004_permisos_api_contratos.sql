-- 004: otorga al rol rol_api_tramita EXECUTE sobre los SP del módulo Contratos y anexos (listar, guardar y eliminar). Requiere 001.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spu_SEL_ContratosAnexos TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spu_INS_ContratoAnexo TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spu_DEL_ContratoAnexo TO rol_api_tramita;
