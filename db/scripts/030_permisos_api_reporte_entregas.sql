-- 030: otorga al rol rol_api_tramita EXECUTE sobre el SP del Reporte de Entregas (lstReporteEntrega.asp). Requiere 001 y 029.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spListaEntregas_v2 TO rol_api_tramita;
