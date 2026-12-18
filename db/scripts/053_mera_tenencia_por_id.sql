-- 053: agrega @MaestroID a spTraeDatosMeraTenencia_v2 (SP propio del 044; no lo usan el ASP ni la Extranet) para abrir una Mera Tenencia por su ID, como spTraeDatosMTEspecifica en el ASP. No toca SP originales.
--
-- Por qué: varias Mera Tenencias de un cliente pueden tener la misma PPU. El ASP las abre desde el
-- Listado Maestro, las guarda y las elimina por su MaestroID; buscando solo por PPU se llegaba siempre
-- a la primera. spTraeDatosMTEspecifica no filtra por cliente y devuelve columnas sin nombre.
--   @MaestroID: esa Mera Tenencia ('M'), solo si es del cliente (aunque no tenga PPU). Ignora los otros.
--   @PPU y @NroOperacion: igual que en el 044. El parámetro es opcional y va al final.
-- OPTION (RECOMPILE): un plan adecuado para cada una de las tres búsquedas.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spTraeDatosMeraTenencia_v2
  @ClienteID numeric(18, 0),
  @PPU varchar(8) = NULL,
  @NroOperacion varchar(30) = NULL,
  @MaestroID numeric(18, 0) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  DECLARE @TipoSolicitud varchar(1) = 'M';
  IF @MaestroID IS NULL AND @PPU IS NOT NULL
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
      (@MaestroID IS NOT NULL AND m.MaestroID = @MaestroID)
      OR (@MaestroID IS NULL AND @PPU IS NOT NULL AND m.PPU = @PPU)
      OR (@MaestroID IS NULL AND @PPU IS NULL AND m.NroOperacion = @NroOperacion AND m.PPU IS NOT NULL)
    )
  ORDER BY m.MaestroID
  OPTION (RECOMPILE);
END
GO

-- CREATE OR ALTER conserva el EXECUTE dado en el 044; se repite por si se aplica solo este script.
GRANT EXECUTE ON OBJECT::dbo.spTraeDatosMeraTenencia_v2 TO rol_api_tramita;
GO
