-- 006: otorga al rol rol_api_tramita EXECUTE sobre los SP de Liquidaciones y Facturas emitidas (listar, guardar, eliminar). Requiere 001.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spu_SEL_Liquidaciones TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spu_INS_Liquidacion TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spu_DEL_Liquidacion TO rol_api_tramita;

GRANT EXECUTE ON OBJECT::dbo.spu_SEL_FacturasEmitidas TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spu_INS_FacturaEmitida TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spu_DEL_FacturaEmitida TO rol_api_tramita;
