-- 013: otorga al rol rol_api_tramita EXECUTE sobre spListadoAvaluoFiscal (Avalúo fiscal, listado y Excel, solo consulta). Requiere 001.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spListadoAvaluoFiscal TO rol_api_tramita;
