-- 011: otorga al rol rol_api_tramita EXECUTE sobre spTraeDireccionPorRut (Búsqueda de direcciones, solo consulta). Requiere 001.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spTraeDireccionPorRut TO rol_api_tramita;
