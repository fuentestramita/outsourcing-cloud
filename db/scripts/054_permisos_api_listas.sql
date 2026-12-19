-- 054: da EXECUTE al rol de la API sobre los SP que agregan un ítem a las listas de los formularios (botones "?" del ASP, ajaxInsertValorCombo.asp). No crea ni modifica SP.
--
-- Solo los 21 que tienen botón en algún formulario. Quedan fuera spCMBInsertMoneda y spCMBInsertValorPrimera,
-- que ninguna página usa.
SET NOCOUNT ON;
GO

GRANT EXECUTE ON OBJECT::dbo.spCMBInsertEstado TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertObsEntrega TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertTipoVehiculo TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertMarcas TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertModelos TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertUnidadCarga TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertCombustible TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertUnidadPotencia TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertCarroceria TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertTipoDocumento TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertNaturalezaDoc TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertNotarios TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertCiudades TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertTituloMT TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertCalidadMT TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertValorTramita TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertValorNotaria TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertValorAnotacion TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertValorTransferencia TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertValorCAV TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBInsertValorDespachoCorreo TO rol_api_tramita;
GO
