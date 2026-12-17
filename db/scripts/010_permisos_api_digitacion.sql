-- 010: otorga al rol rol_api_tramita EXECUTE sobre spDigitacion (registro del tiempo de uso de cada pantalla, como el ASP). Requiere 001.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spDigitacion TO rol_api_tramita;
