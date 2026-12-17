-- 028: otorga al rol rol_api_tramita EXECUTE sobre los SP de la pantalla Productos (lstProductos, lstProductosExcel, lstArchivoPrettExcel y EtiquetasExcel). Requiere 001 y 024 a 027. La función 023 no necesita permiso: la usan los SP (encadenamiento de propiedad), y spListadoDespachoCorreo_v2 ejecuta el original con el mismo dueño.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spListadoProducto_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListadoDespachoCorreo_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spAsignaProducto_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spDeleteProducto_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListaEstados TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGetDatosCliente TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGetLabelExcel TO rol_api_tramita;
