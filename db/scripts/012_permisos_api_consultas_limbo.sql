-- 012: otorga al rol rol_api_tramita EXECUTE sobre spListaConsultasCliente (Reporte de consultas Limbo, solo consulta). Requiere 001.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spListaConsultasCliente TO rol_api_tramita;
