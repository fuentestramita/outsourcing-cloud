-- 032: otorga al rol rol_api_tramita EXECUTE sobre spListaDiasDigitacion, el SP del Reporte de Digitación (lstReporteDigitacion.asp). Se usa sin cambios. Requiere 001.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spListaDiasDigitacion TO rol_api_tramita;
