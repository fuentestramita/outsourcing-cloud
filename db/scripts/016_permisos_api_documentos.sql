-- 016: otorga al rol rol_api_tramita EXECUTE sobre los SP de la pantalla Documentos (vwDocumentos, vwDocumentosExcel y frmDocumento). Requiere 001, 014 y 015.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spSelectDocumentos_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spAsignaCodigoDespachoCorreo_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spDatosMaestroDocumento TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertDocumento TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spDeleteMaestroDocumento TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spDatosCargaDespacho TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.sp_selectObservacionesCorreo TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spTraeUltimaDireccionCliente TO rol_api_tramita;
