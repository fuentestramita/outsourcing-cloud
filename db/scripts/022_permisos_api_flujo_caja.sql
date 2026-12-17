-- 022: otorga al rol rol_api_tramita EXECUTE sobre los SP de la pantalla Flujo de caja (lstFlujoCaja y lstFlujoCajaExcel). Son SP existentes, sin cambios. Requiere 001; spListaClientes ya está en 002.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spListaClientesFlujo TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spValoresServicio TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spValoresReembolso TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spValoresProducto TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spSelectValorUF TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertValorUF TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListaCostosAdicionales TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertCostoMensual TO rol_api_tramita;
