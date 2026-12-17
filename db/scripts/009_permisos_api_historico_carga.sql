-- 009: otorga al rol rol_api_tramita EXECUTE sobre spListaHistoricoCarga_v2 (listado Histórico de carga, solo consulta). Requiere 001 y 007.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spListaHistoricoCarga_v2 TO rol_api_tramita;
