-- 037: da EXECUTE al rol de la API sobre los SP de Despacho Correo (printDespachoCorreo.asp y pagPrintDespachoCorreo.asp), todos existentes y sin cambios.
SET NOCOUNT ON;
GO

GRANT EXECUTE ON OBJECT::dbo.spSelDespachosImpresion TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spLimpiaDespachoCorreo TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spLimpiaDespachoCorreoDocumento TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListaImpresionDespachoCorreo TO rol_api_tramita;
GO
