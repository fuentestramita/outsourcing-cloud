-- 031: otorga al rol rol_api_tramita EXECUTE sobre spuSelInformeGestion, el SP del Reporte de Gestión (lstReporteGestion.asp). Se usa sin cambios: ya devuelve columnas con nombre. Requiere 001.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spuSelInformeGestion TO rol_api_tramita;
