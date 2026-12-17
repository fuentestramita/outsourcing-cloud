-- 044: crea spTraeDatosMeraTenencia_v2 (columnas con nombre) y da EXECUTE al rol de la API sobre los SP del "Formulario Mera Tenencia" (frmMeraTenencia.asp). No modifica SP existentes.
--
-- spTraeDatosMeraTenencia y spDatosMeraNroContrato devuelven columnas sin nombre (fechas convertidas y,
-- cuando el cliente no tiene Mera Tenencia para la PPU, un -1 sin nombre con los datos de su Primera
-- Inscripción). El _v2 reúne los dos usos con las mismas columnas, todas con nombre:
--   @PPU: la Mera Tenencia ('M') del cliente con esa PPU o, si no tiene, su Primera Inscripción ('P'),
--         con DesdePrimera = 1 y MaestroID = -1 (lo mismo que spTraeDatosMeraTenencia);
--   @NroOperacion (sin @PPU): las Mera Tenencias del cliente de ese contrato que ya tienen PPU (lo mismo
--         que spDatosMeraNroContrato), cuya primera fila llena el formulario de la búsqueda por contrato.
-- Ordena por MaestroID: con varias filas la pantalla toma la primera, como el ASP.
--
-- SP usados sin cambios: spInsertMeraTenencia (guardar y "Crear Mera Tenencias"), spTraeListaPPUContrato
-- (PPU del contrato), spGetDatosPrimeraInscripcion (datos del cliente de la Primera Inscripción en la
-- búsqueda por contrato), spTraeUltimaDireccionCliente (nombre del mero tenedor por RUT), spListadoMonto,
-- y las listas y el guardado de Reingreso Mera Tenencia (043) para "Copiar a Reingreso MT".
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spTraeDatosMeraTenencia_v2
  @ClienteID numeric(18, 0),
  @PPU varchar(8) = NULL,
  @NroOperacion varchar(30) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  DECLARE @TipoSolicitud varchar(1) = 'M';
  IF @PPU IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM dbo.Maestro WHERE PPU = @PPU AND TipoSolicitudID = 'M' AND ClienteID = @ClienteID)
    SET @TipoSolicitud = 'P';

  SELECT
    CAST(CASE WHEN @TipoSolicitud = 'P' THEN 1 ELSE 0 END AS bit) AS DesdePrimera,
    CAST(CASE WHEN @TipoSolicitud = 'P' THEN -1 ELSE m.MaestroID END AS numeric(18, 0)) AS MaestroID,
    m.PPU,
    m.PPUDV,
    CASE WHEN @TipoSolicitud = 'M' THEN m.NroDocumento END AS NroDocumento,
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
    CASE WHEN @TipoSolicitud = 'M' THEN CONVERT(varchar(10), m.FechaDocumento, 103) END AS FechaDocumento,
    CASE WHEN @TipoSolicitud = 'M' THEN m.LugarDocumentoID END AS LugarDocumentoID,
    CASE WHEN @TipoSolicitud = 'M' THEN m.AutorizanteDocumentoID END AS AutorizanteDocumentoID,
    CASE WHEN @TipoSolicitud = 'M' THEN m.Tribunal END AS Tribunal,
    CASE WHEN @TipoSolicitud = 'M' THEN m.AnoCausa END AS AnoCausa,
    CASE WHEN @TipoSolicitud = 'M' THEN CONVERT(varchar(10), m.FechaIngresoRNVM, 103) END AS FechaIngresoRNVM,
    CASE WHEN @TipoSolicitud = 'M' THEN m.Folio END AS Folio,
    CASE WHEN @TipoSolicitud = 'M' THEN m.EstadoRNVMID END AS EstadoRNVMID,
    CASE WHEN @TipoSolicitud = 'M' THEN CONVERT(varchar(10), m.FechaRecepcionBanco, 103) END AS FechaRecepcionBanco,
    CASE WHEN @TipoSolicitud = 'M' THEN m.Comentario END AS Comentario,
    CASE WHEN @TipoSolicitud = 'M' THEN m.URLPdf END AS URLPdf,
    CASE WHEN @TipoSolicitud = 'M' THEN CONVERT(varchar(10), m.FechaAnotacion, 103) END AS FechaAnotacion,
    m.NroOperacion,
    m.Origen,
    CASE WHEN @TipoSolicitud = 'M' THEN m.EnviadoRegistro END AS EnviadoRegistro,
    CASE WHEN @TipoSolicitud = 'M' THEN m.CorrelativoEntrega END AS CorrelativoEntrega,
    CASE WHEN @TipoSolicitud = 'M' THEN CONVERT(varchar(10), m.FechaDigitado, 103) END AS FechaDigitado,
    CASE WHEN @TipoSolicitud = 'M' THEN m.EnviarRegistro ELSE CAST(0 AS bit) END AS EnviarRegistro,
    CASE WHEN @TipoSolicitud = 'M' THEN m.ReenviarLimbo ELSE CAST(0 AS bit) END AS ReenviarLimbo,
    CASE WHEN @TipoSolicitud = 'M' THEN m.ObservacionesLimbo END AS ObservacionesLimbo,
    (
      SELECT TOP 1 e.Estado
      FROM dbo.Estado AS e
      JOIN dbo.Maestro AS p ON p.EstadoRNVMID = e.EstadoID
      WHERE p.TipoSolicitudID = 'P' AND p.PPU = m.PPU AND p.ClienteID = m.ClienteID
    ) AS EstadoPrimera,
    m.ValorNotaria,
    m.ValorTramita,
    m.ValorAnotacion,
    m.NroSolicitudRNVM,
    CONVERT(varchar(10), m.FechaSolicitudRNVM, 103) AS FechaSolicitudRNVM,
    m.chkRut,
    m.chkEC,
    m.NroBienes,
    m.AnoFiltro
  FROM dbo.Maestro AS m
  WHERE m.ClienteID = @ClienteID
    AND m.TipoSolicitudID = @TipoSolicitud
    AND (
      (@PPU IS NOT NULL AND m.PPU = @PPU)
      OR (@PPU IS NULL AND m.NroOperacion = @NroOperacion AND m.PPU IS NOT NULL)
    )
  ORDER BY m.MaestroID;
END
GO

GRANT EXECUTE ON OBJECT::dbo.spTraeDatosMeraTenencia_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertMeraTenencia TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spTraeListaPPUContrato TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGetDatosPrimeraInscripcion TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spTraeUltimaDireccionCliente TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListadoMonto TO rol_api_tramita;
GO
