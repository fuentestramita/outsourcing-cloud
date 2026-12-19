-- 056: "Transferencia a Banco" (frmTransferenciaBanco.asp): spTraeDatosTransferencia_v2 recibe el tipo de trámite y spDatosImpresoTransferencia_v2 acepta también los "B". Solo cambia SP _v2 propios (046 y 049); no modifica SP existentes.
--
-- spTraeDatosTransferencia_v2: nuevo parámetro opcional @TipoSolicitudID, 'T' por defecto (mismo resultado que
-- el 046). Con 'B' busca la Transferencia a Banco del cliente y, si no la hay, la Primera Inscripción de la
-- placa. El original (spTraeDatosTransferenciaBanco) solo encontraba la "B" si la placa tenía además una "T".
-- spDatosImpresoTransferencia_v2: las tres impresiones de Transferencia sirven también para un trámite "B".
-- El guardado usa spInsertTransferenciaBanco sin cambios (EXECUTE en 046).
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spTraeDatosTransferencia_v2
  @ClienteID numeric(18, 0),
  @PPU varchar(8),
  @MaestroID numeric(18, 0) = -1,
  @TipoSolicitudID varchar(1) = 'T' -- 'T' Transferencia, 'B' Transferencia a Banco
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  DECLARE @DesdePrimeraInscripcion bit = CASE
    WHEN EXISTS (SELECT 1 FROM dbo.Maestro WHERE PPU = @PPU AND TipoSolicitudID = @TipoSolicitudID AND ClienteID = @ClienteID)
    THEN 0 ELSE 1 END;

  -- Con DesdePrimeraInscripcion = 1 las columnas de personas van cruzadas como en el original: el
  -- propietario actual es el adquirente de la Primera Inscripción y el adquirente, su propietario actual.
  SELECT
    DesdePrimeraInscripcion = @DesdePrimeraInscripcion,
    MaestroID = CASE WHEN @DesdePrimeraInscripcion = 1 THEN -1 ELSE m.MaestroID END,
    m.PPU,
    m.PPUDV,
    m.NroOperacion,
    NroSolicitudRNVM = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE m.NroSolicitudRNVM END,
    FechaIngresoRNVM = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE CONVERT(varchar(10), m.FechaIngresoRNVM, 103) END,
    EstadoRNVMID = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE m.EstadoRNVMID END,
    NroFactura = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE m.NroFactura END,
    FechaRecepcionBanco = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE CONVERT(varchar(10), m.FechaRecepcionBanco, 103) END,
    TieneInscripcionOriginal = CASE WHEN @DesdePrimeraInscripcion = 1 THEN CAST(0 AS bit) ELSE m.TieneInscripcionOriginal END,
    m.EstaEntregado,
    TipoVehiculoID = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.TipoVehiculoID ELSE ISNULL(m.TipoVehiculoID, (SELECT TOP 1 b.TipoVehiculoID FROM dbo.Maestro b WHERE b.PPU = m.PPU AND b.TipoSolicitudID = 'P')) END,
    MarcaID = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.MarcaID ELSE ISNULL(m.MarcaID, (SELECT TOP 1 b.MarcaID FROM dbo.Maestro b WHERE b.PPU = m.PPU AND b.TipoSolicitudID = 'P')) END,
    ModeloID = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.ModeloID ELSE ISNULL(m.ModeloID, (SELECT TOP 1 b.ModeloID FROM dbo.Maestro b WHERE b.PPU = m.PPU AND b.TipoSolicitudID = 'P')) END,
    AnoFabricacion = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.AnoFabricacion ELSE ISNULL(m.AnoFabricacion, (SELECT TOP 1 b.AnoFabricacion FROM dbo.Maestro b WHERE b.PPU = m.PPU AND b.TipoSolicitudID = 'P')) END,
    NroMotor = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.NroMotor ELSE ISNULL(m.NroMotor, (SELECT TOP 1 b.NroMotor FROM dbo.Maestro b WHERE b.PPU = m.PPU AND b.TipoSolicitudID = 'P')) END,
    NroChasis = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.NroChasis ELSE ISNULL(m.NroChasis, (SELECT TOP 1 b.NroChasis FROM dbo.Maestro b WHERE b.PPU = m.PPU AND b.TipoSolicitudID = 'P')) END,
    Color = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.Color ELSE ISNULL(m.Color, (SELECT TOP 1 b.Color FROM dbo.Maestro b WHERE b.PPU = m.PPU AND b.TipoSolicitudID = 'P')) END,
    m.NroSerieVin,
    m.TipoDocumentoID,
    NroDocumento = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE m.NroDocumento END,
    LugarDocumento = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE m.LugarDocumento END,
    FechaDocumento = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE CONVERT(varchar(10), m.FechaDocumento, 103) END,
    EmisorDocumento = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE m.EmisorDocumento END,
    RutEmisorDocumento = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE m.RutEmisorDocumento END,
    m.PrecioVenta,
    m.DerechoMunicipal,
    m.AvaluoFiscal,
    m.NotarioID,
    RutPropietarioActual = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.RutAdquirente ELSE m.RutPropietarioActual END,
    NombreRazonSocialPropietarioActual = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.NombreRazonSocialAdquirente ELSE m.NombreRazonSocialPropietarioActual END,
    DireccionPropietarioActual = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.DireccionAdquirente ELSE m.DireccionPropietarioActual END,
    NumeroDireccionPropietarioActual = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.NumeroDireccionAdquirente ELSE m.NumeroDireccionPropietarioActual END,
    ComplementoDireccionPropietarioActual = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.ComplementoDireccionAdquirente ELSE m.ComplementoDireccionPropietarioActual END,
    ComunaPropietarioActual = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.ComunaAdquirente ELSE m.ComunaPropietarioActual END,
    CiudadPropietarioActual = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.CiudadAdquirente ELSE m.CiudadPropietarioActual END,
    RutAdquirente = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.RutPropietarioActual ELSE m.RutAdquirente END,
    NombreRazonSocialAdquirente = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.NombreRazonSocialPropietarioActual ELSE m.NombreRazonSocialAdquirente END,
    DireccionAdquirente = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.DireccionPropietarioActual ELSE m.DireccionAdquirente END,
    NumeroDireccionAdquirente = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.NumeroDireccionPropietarioActual ELSE m.NumeroDireccionAdquirente END,
    ComplementoDireccionAdquirente = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.ComplementoDireccionPropietarioActual ELSE m.ComplementoDireccionAdquirente END,
    ComunaAdquirente = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.ComunaPropietarioActual ELSE m.ComunaAdquirente END,
    CiudadAdquirente = CASE WHEN @DesdePrimeraInscripcion = 1 THEN m.CiudadPropietarioActual ELSE m.CiudadAdquirente END,
    ClaveCorreo = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE m.ClaveCorreo END,
    FechaDigitado = CONVERT(varchar(10), m.FechaDigitado, 103),
    m.TieneListadoTR,
    m.Material,
    m.IndicarAlerta,
    CorrelativoEntrega = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE m.CorrelativoEntrega END,
    Comentario = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE m.Comentario END,
    ReenviarLimbo = CASE WHEN @DesdePrimeraInscripcion = 1 THEN CAST(0 AS bit) ELSE m.ReenviarLimbo END,
    m.Oficina,
    ObservacionesLimbo = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE m.ObservacionesLimbo END,
    EstadoAlzamiento = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE alz.Estado END,
    Folio = CASE WHEN @DesdePrimeraInscripcion = 1 THEN NULL ELSE m.Folio END,
    FechaSolicitudRNVM = CONVERT(varchar(10), m.FechaSolicitudRNVM, 103),
    m.Limitaciones,
    m.ZonaFranca,
    m.MeraTenencia,
    m.PreTransRUTProActual,
    m.Origen,
    m.RechazoPrimera,
    m.ValorNotaria,
    m.ValorTramita,
    m.ValorTransferencia,
    m.ValorCAV,
    m.ValorAlzamientoTransferencia,
    m.ValorDespachoCorreo,
    m.CodigoCliente,
    m.ImpuestoTGR,
    m.OficinaSolicitudMT,
    m.NroSolicitudMT,
    FechaSolicitudMT = CONVERT(varchar(10), m.FechaSolicitudMT, 103),
    m.CodigoDespachoCorreo,
    m.EstadoEntrega,
    m.ObservacionCorreoID,
    m.ImprimirParaDespachoCorreo,
    m.Contacto,
    m.TelefonoContacto,
    m.EmailContacto,
    m.SolicitudTransferencia,
    m.SolicitudAlzamiento,
    m.FacturaTransferencia,
    m.CertificadoAnotacionesVigentes,
    m.PagoF23TGR,
    m.BoletaNotaria,
    m.CesionDerechos,
    FechaEntSolicitudMT = CONVERT(varchar(10), m.FechaEntSolicitudMT, 103),
    m.NroEntSolicitudMT,
    m.OficinaEntSolicitudMT,
    m.SolicitaDespacho,
    m.RutCliente,
    m.RazonSocialCliente,
    VctoCtoL = CONVERT(varchar(10), m.VctoCtoL, 103),
    m.DomicilioCliente,
    m.NumDomicilioCliente,
    m.ComplementoCliente,
    m.ComunaCliente,
    m.CiudadCliente,
    m.ContactoTransferencia,
    m.TelefonoContactoTransferencia,
    m.EMailContactoTransferencia,
    m.FotoCopiaRutBanco,
    m.chkCertificadoCombustibles,
    m.chkCertificadoLeasing,
    m.chkDetalleValores,
    m.chkPadron,
    m.chkCompraVenta,
    m.chkOrdenJudicial,
    m.chkRut,
    m.chkEC,
    m.F88,
    m.ValorF88,
    FechaEntrega = CONVERT(varchar(10), m.FechaEntrega, 103),
    FechaPadron = CONVERT(varchar(10), m.FechaPadron, 103),
    m.AnoFiltro,
    m.Multas,
    m.Ejecutivo,
    m.Sucursal,
    m.NroValija,
    m.EntregaValija,
    FechaEntregaValija = CONVERT(varchar(10), m.FechaEntregaValija, 103)
  FROM dbo.Maestro m
  OUTER APPLY (
    SELECT TOP 1 e.Estado
    FROM dbo.Maestro a
    JOIN dbo.Estado e ON e.EstadoID = a.EstadoRNVMID
    WHERE a.TipoSolicitudID = 'A' AND a.PPU = @PPU
    ORDER BY a.MaestroID
  ) alz
  WHERE m.PPU = @PPU
    AND m.ClienteID = @ClienteID
    AND m.TipoSolicitudID = CASE WHEN @DesdePrimeraInscripcion = 1 THEN 'P' ELSE @TipoSolicitudID END
    AND (@MaestroID = -1 OR m.MaestroID = @MaestroID)
  ORDER BY m.MaestroID;
END
GO

CREATE OR ALTER PROCEDURE dbo.spDatosImpresoTransferencia_v2
  @ClienteID numeric(18, 0),
  @MaestroID numeric(18, 0)
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  SELECT
    M.MaestroID,
    M.PPU,
    TV.TipoVehiculo,
    MA.Marca,
    MO.Modelo,
    M.AnoFabricacion,
    M.Color,
    M.NroMotor,
    M.NroChasis,
    M.NroSerieVin,
    TD.TipoDocumento,
    M.NroDocumento,
    M.LugarDocumento,
    FechaDocumento = CONVERT(varchar(10), M.FechaDocumento, 103),
    M.EmisorDocumento,
    M.RutEmisorDocumento,
    M.PrecioVenta,
    M.AvaluoFiscal,
    M.NotarioID,
    M.RutPropietarioActual,
    M.NombreRazonSocialPropietarioActual,
    M.DireccionPropietarioActual,
    M.NumeroDireccionPropietarioActual,
    M.ComplementoDireccionPropietarioActual,
    M.ComunaPropietarioActual,
    M.RutAdquirente,
    M.NombreRazonSocialAdquirente,
    M.DireccionAdquirente,
    M.NumeroDireccionAdquirente,
    M.ComplementoDireccionAdquirente,
    M.ComunaAdquirente,
    M.CiudadAdquirente,
    M.Comentario,
    M.OficinaSolicitudMT,
    M.NroSolicitudMT,
    FechaSolicitudMT = CONVERT(varchar(10), M.FechaSolicitudMT, 103),
    FechaHoy = CONVERT(varchar(10), GETDATE(), 103)
  FROM dbo.Maestro AS M
    LEFT JOIN dbo.TipoVehiculo AS TV ON M.TipoVehiculoID = TV.TipoVehiculoID
    LEFT JOIN dbo.Marcas AS MA ON M.MarcaID = MA.MarcaID
    LEFT JOIN dbo.Modelos AS MO ON M.ModeloID = MO.ModeloID AND MO.MarcaID = MA.MarcaID
    LEFT JOIN dbo.TipoDocumento AS TD ON M.TipoDocumentoID = TD.TipoDocumentoID
  WHERE M.ClienteID = @ClienteID
    AND M.MaestroID = @MaestroID
    AND M.TipoSolicitudID IN ('T', 'B');
END
GO

GRANT EXECUTE ON OBJECT::dbo.spTraeDatosTransferencia_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spDatosImpresoTransferencia_v2 TO rol_api_tramita;
GO
