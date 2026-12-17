-- 043: crea spTraeDatosReingresoMeraTenencia_v2 (columnas con nombre y fechas dd/mm/aaaa) y da EXECUTE al rol de la API sobre los SP del "Formulario Reingreso Mera Tenencia" (frmReingresoMeraTenencia.asp). No modifica SP existentes.
--
-- spTraeDatosReingresoMeraTenencia devuelve, cuando el cliente no tiene Reingreso MT (TipoSolicitudID 'D')
-- para la PPU, una primera columna sin nombre (-1) con los datos de su Transferencia ('T'). El _v2 hace lo
-- mismo con nombres únicos, solo las columnas que usa la pantalla, fechas como texto dd/mm/aaaa y:
--   DesdeTransferencia = 1 cuando los datos salen de la Transferencia (MaestroID = -1);
--   NombreRazonSocialMeroTenedor, que el original no devuelve, para conservarlo al guardar.
-- Con varias filas ordena por MaestroID para que la API tome siempre la misma.
--
-- SP usados sin cambios: spInsertReingresoMeraTenencia (guardar) y las listas de la pantalla.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spTraeDatosReingresoMeraTenencia_v2
  @ClienteID numeric(18, 0),
  @PPU varchar(8)
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  IF EXISTS (SELECT 1 FROM dbo.Maestro WHERE PPU = @PPU AND TipoSolicitudID = 'D' AND ClienteID = @ClienteID)
  BEGIN
    SELECT
      CAST(0 AS bit) AS DesdeTransferencia,
      m.MaestroID,
      m.PPU,
      m.PPUDV,
      m.NroDocumento,
      m.RutPropietarioActual,
      m.NombreRazonSocialPropietarioActual,
      m.TituloMeraTenenciaID,
      m.CalidadMeraTenenciaID,
      m.RutMeroTenedor,
      m.NombreRazonSocialMeroTenedor,
      m.RutSolicitante,
      m.TelefonoSolicitante,
      m.TipoDocumentoID,
      m.NaturalezaDocumentoID,
      CONVERT(varchar(10), m.FechaDocumento, 103) AS FechaDocumento,
      m.LugarDocumentoID,
      m.AutorizanteDocumentoID,
      m.Tribunal,
      m.AnoCausa,
      CONVERT(varchar(10), m.FechaIngresoRNVM, 103) AS FechaIngresoRNVM,
      m.Folio,
      m.EstadoRNVMID,
      CONVERT(varchar(10), m.FechaRecepcionBanco, 103) AS FechaRecepcionBanco,
      m.Comentario,
      m.URLPdf,
      CONVERT(varchar(10), m.FechaAnotacion, 103) AS FechaAnotacion,
      m.NroOperacion,
      m.Origen,
      m.EnviadoRegistro,
      m.CorrelativoEntrega,
      CONVERT(varchar(10), m.FechaDigitado, 103) AS FechaDigitado,
      m.EnviarRegistro,
      m.ReenviarLimbo,
      m.ObservacionesLimbo,
      m.AnoFiltro
    FROM dbo.Maestro AS m
    WHERE m.PPU = @PPU AND m.ClienteID = @ClienteID AND m.TipoSolicitudID = 'D'
    ORDER BY m.MaestroID;
  END
  ELSE
  BEGIN
    SELECT
      CAST(1 AS bit) AS DesdeTransferencia,
      CAST(-1 AS numeric(18, 0)) AS MaestroID,
      m.PPU,
      m.PPUDV,
      CAST(NULL AS numeric(18, 0)) AS NroDocumento,
      m.RutPropietarioActual,
      m.NombreRazonSocialPropietarioActual,
      m.TituloMeraTenenciaID,
      m.CalidadMeraTenenciaID,
      m.RutMeroTenedor,
      CAST(NULL AS varchar(500)) AS NombreRazonSocialMeroTenedor,
      m.RutSolicitante,
      m.TelefonoSolicitante,
      m.TipoDocumentoID,
      m.NaturalezaDocumentoID,
      CAST(NULL AS varchar(10)) AS FechaDocumento,
      CAST(NULL AS numeric(18, 0)) AS LugarDocumentoID,
      CAST(NULL AS numeric(18, 0)) AS AutorizanteDocumentoID,
      CAST(NULL AS varchar(50)) AS Tribunal,
      CAST(NULL AS smallint) AS AnoCausa,
      CAST(NULL AS varchar(10)) AS FechaIngresoRNVM,
      CAST(NULL AS numeric(18, 0)) AS Folio,
      CAST(NULL AS numeric(18, 0)) AS EstadoRNVMID,
      CAST(NULL AS varchar(10)) AS FechaRecepcionBanco,
      CAST(NULL AS varchar(1024)) AS Comentario,
      CAST(NULL AS varchar(50)) AS URLPdf,
      CAST(NULL AS varchar(10)) AS FechaAnotacion,
      m.NroOperacion,
      m.Origen,
      CAST(NULL AS bit) AS EnviadoRegistro,
      CAST(NULL AS int) AS CorrelativoEntrega,
      CAST(NULL AS varchar(10)) AS FechaDigitado,
      CAST(0 AS bit) AS EnviarRegistro,
      CAST(0 AS bit) AS ReenviarLimbo,
      CAST(NULL AS varchar(200)) AS ObservacionesLimbo,
      m.AnoFiltro
    FROM dbo.Maestro AS m
    WHERE m.PPU = @PPU AND m.ClienteID = @ClienteID AND m.TipoSolicitudID = 'T'
    ORDER BY m.MaestroID;
  END
END
GO

GRANT EXECUTE ON OBJECT::dbo.spTraeDatosReingresoMeraTenencia_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertReingresoMeraTenencia TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListaTituloMeraTenencia TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCalidadMeroTenedor TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListaTipoDocumentos TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spNaturalezaDocumento TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListaNotarios TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBCiudades TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGetDatosCliente TO rol_api_tramita;
GO
