-- 040: da EXECUTE al rol de la API sobre los SP de "Carga de banco" (carga.asp y las carga*.asp de cada producto). No crea ni modifica SP.
--
-- Los SP se usan sin cambios: reciben todo por parámetro y no tienen SQL dinámico.
--   spInsertCargaMeraTenencia       Mera Tenencia (cargabanco.asp)
--   spCargaBancoPrimeraInscripcion  Primera Inscripción (cargabancoPrimera.asp)
--   sp_TipoVehiculo                 busca el ID del tipo de vehículo (Primera Inscripción)
--   spCargaBancoTransferencias      Transferencia (cargaBancoTransferencia.asp)
--   spCargaBancoAlzamiento          Alzamiento (cargabancoAlzamiento.asp)
--   spCargaBancoReingreso           Reingreso (cargabancoReingreso.asp)
--   spCargaPRETT                    PRE-TRANSFERENCIA (cargaPRETRANSFERENCIA.asp)
--   spInsertDespachoCorreo          Carga Direcciones Despacho Correo (cargaDespachoCorreo.asp)
--   spInsertCargaDocumento          Carga Documentos (cargaDocumentos.asp)
--   sp_HistoricoCarga               Histórico de carga de cada fila cargada
SET NOCOUNT ON;
GO

GRANT EXECUTE ON OBJECT::dbo.spInsertCargaMeraTenencia TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCargaBancoPrimeraInscripcion TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.sp_TipoVehiculo TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCargaBancoTransferencias TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCargaBancoAlzamiento TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCargaBancoReingreso TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCargaPRETT TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertDespachoCorreo TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertCargaDocumento TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.sp_HistoricoCarga TO rol_api_tramita;
GO
