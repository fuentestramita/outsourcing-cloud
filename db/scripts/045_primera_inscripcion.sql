-- 045: crea spTraeDatosPrimeraInscripcion_v2 (columnas con nombre único) y da EXECUTE al rol de la API sobre los SP del "Formulario Primera Inscripción" (frmPrimeraInscripcion.asp). No modifica SP existentes.
--
-- spGetDatosPrimeraInscripcion devuelve columnas sin nombre (Vcto.Cto.L., Fecha Ingreso TAG y, en una
-- rama, chkRUT) y repite PendienteContrato donde el ASP lee "Despacho Externo". El _v2 devuelve las
-- mismas filas, con las dos ramas del original en una sola consulta:
--   @MaestroID <> -1: la Primera Inscripción ('P') del cliente con ese ID, sin los datos de Personas;
--   @MaestroID = -1: las del cliente que cumplen los filtros dados (PPU, N° Factura, RUT Factura; -1 =
--         sin filtro), con RUT/EC/CI y representante legal completados desde Personas, como el original.
-- Cambios: todas las columnas tienen nombre, se devuelve DespachoExterno (el original repetía
-- PendienteContrato) y se agregan los campos que la pantalla no muestra pero el guardado debe conservar.
-- Ordena por MaestroID.
--
-- SP usados sin cambios: spInsertPrimeraInscripcion, spDeletePrimeraInscripcion, spSelectDespacho y
-- spInsertDespacho (despachos 1 a 4), spSELValidaMotor y spSELValidaChasis (aviso de motor o chasis
-- repetido), spDatosCargaDespacho (datos de contacto de la carga del banco), sp_selectObservacionesCorreo,
-- spListaMarca, spListaModelosPorMarca, spBuscaCodigoCIT, spSelDatosPersona, las listas spCMB* del
-- formulario y lo ya habilitado en 041 y 044 (spGetDatosCliente, spTraeUltimaDireccionCliente,
-- spListadoMonto, spObervacionesLimbo, sp_ListaProductosPPU_v2).
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spTraeDatosPrimeraInscripcion_v2
  @ClienteID numeric(18, 0),
  @MaestroID numeric(18, 0) = -1,
  @NroFactura numeric(18, 0) = -1,
  @RutEmisorDocumento varchar(13) = '-1',
  @PPU varchar(8) = '-1'
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  SELECT
    m.MaestroID,
    m.NroSolicitudRNVM,
    m.PPU,
    m.PPUDV,
    FechaSolicitudRNVM = CONVERT(varchar(10), m.FechaSolicitudRNVM, 103),
    m.NroOperacion,
    m.NroFactura,
    FechaRecepcionBanco = CONVERT(varchar(10), m.FechaRecepcionBanco, 103),
    m.ObservacionID,
    m.NroPlacas,
    TieneFacturaOriginal = ISNULL(m.TieneFacturaOriginal, 0),
    TieneInscripcionOriginal = ISNULL(m.TieneInscripcionOriginal, 0),
    TieneCopias = ISNULL(m.TieneCopias, 0),
    TieneNroPlaca = ISNULL(m.TieneNroPlaca, 0),
    m.EstadoRNVMID,
    FechaIngresoRNVM = CONVERT(varchar(10), m.FechaIngresoRNVM, 103),
    m.Oficina,
    m.TipoVehiculoID,
    m.MarcaID,
    m.ModeloID,
    m.AnoFabricacion,
    m.Color,
    m.NroPuertas,
    m.NroAsientos,
    m.Carga,
    m.UnidadCargaID,
    m.NroMotor,
    m.NroChasis,
    m.NroSerieVIN,
    m.NroVIN,
    m.CombustibleID,
    m.PesoBruto,
    m.UnidadPesoID,
    m.Traccion,
    m.PotenciaMotor,
    m.UnidadPotenciaID,
    m.TipoTraccion,
    m.CarroceriaID,
    m.OtraCarroceria,
    m.NroEjesDisponibles,
    m.RutAdquirente,
    m.NombreRazonSocialAdquirente,
    m.NombresAdquirente,
    m.DireccionAdquirente,
    m.NumeroDireccionAdquirente,
    m.ComplementoDireccionAdquirente,
    m.ComunaAdquirente,
    m.CiudadAdquirente,
    m.TipoDocumentoID,
    m.NaturalezaAdquisicion,
    m.NroDocumento,
    m.LugarDocumento,
    FechaDocumento = CONVERT(varchar(10), m.FechaDocumento, 103),
    m.EmisorDocumento,
    m.RutEmisorDocumento,
    m.Acreedor,
    FechaDigitado = CONVERT(varchar(10), m.FechaDigitado, 103),
    TieneListadoPI = ISNULL(m.TieneListadoPI, 0),
    m.Comentario,
    m.CorrelativoEntrega,
    m.ReenviarLimbo,
    m.PrecioVenta,
    m.ObservacionesLimbo,
    m.Folio,
    EstadoMT = ISNULL(
      (SELECT TOP 1 e.Estado FROM dbo.Estado e JOIN dbo.Maestro mi ON mi.EstadoRNVMID = e.EstadoID
        WHERE mi.TipoSolicitudID = 'M' AND mi.PPU = m.PPU AND mi.ClienteID = m.ClienteID),
      (SELECT TOP 1 e.Estado FROM dbo.Estado e JOIN dbo.Maestro mi ON mi.EstadoRNVMID = e.EstadoID
        WHERE mi.TipoSolicitudID = 'M' AND mi.NroOperacion = m.NroOperacion AND mi.ClienteID = m.ClienteID)),
    m.RutCliente,
    m.RazonSocialCliente,
    m.ValorInscripcion,
    m.ValorTramita,
    m.RazonSocialProveedor,
    m.DomicilioCliente,
    m.NumDomicilioCliente,
    m.ComplementoCliente,
    m.ComunaCliente,
    m.CiudadCliente,
    NroOperacionMT = (SELECT TOP 1 mi.NroOperacion FROM dbo.Maestro mi
                       WHERE mi.TipoSolicitudID = 'M' AND mi.PPU = m.PPU),
    m.ValorNotaria,
    VencimientoContrato = CONVERT(varchar(10), m.VctoCtoL, 103),
    m.ClaveCorreo,
    m.CodigoCliente,
    m.TieneTAG,
    FechaIngresoTAG = CONVERT(varchar(10), m.FechaIngresoTAG, 103),
    m.CodigoDespachoCorreo,
    m.EstadoEntrega,
    m.ObservacionCorreoID,
    m.ImprimirParaDespachoCorreo,
    m.Contacto,
    m.TelefonoContacto,
    m.EMailContacto,
    m.chkFotocopiaLegalizada,
    m.chkFotocopiaLegalizadaDI,
    m.chk1U,
    m.chk2U,
    m.chk3U,
    m.chk4U,
    m.chkSolicitudPrimera,
    m.chkCertificadoLeasing,
    m.chkCertificadoCombustibles,
    m.chkContratoTelevia,
    m.chkConvenioPAC,
    m.chkDispositivoTelevia,
    m.chkContratoLeasing,
    m.chkPadron,
    m.PendienteContrato,
    m.PendienteAnotacionMeratenencia,
    m.DespachoExterno,
    m.FotocopiaLegalizadaNotaCredito,
    m.FotocopiaLegalizadaCert5594,
    m.ValorDespachoCorreo,
    m.FotocopiaRUTBanco,
    m.SolicitaDespacho,
    FechaRecepcionPadron = CONVERT(varchar(10), m.FechaRecepcionPadron, 103),
    chkRUT = CASE WHEN c.chkRUT <> 0 THEN c.chkRUT ELSE m.chkRut END,
    chkEC = CASE WHEN c.chkEC <> 0 THEN c.chkEC ELSE m.chkEC END,
    chkCI = CASE WHEN c.chkCI <> 0 THEN c.chkCI ELSE m.chkCI END,
    m.NetoFactura,
    m.IvaFactura,
    m.CodigoCit,
    m.InformativoSeguro,
    m.F88,
    m.ValorF88,
    -- As the original: without a delivery date of the mail, three days after the delivery.
    FechaEntregaCorreo = CONVERT(varchar(10),
      CASE WHEN ISNULL(m.FechaEntregaCorreo, '') = '' THEN DATEADD(day, 3, m.FechaEntrega) ELSE m.FechaEntregaCorreo END, 103),
    m.ImprimirParaDespachoPadron,
    m.SolicitaDespachoPadron,
    m.CodigoDespachoPadron,
    m.EstadoEntregaPadron,
    m.ObservacionDespachoPadronID,
    FechaEntregaPadron = CONVERT(varchar(10), m.FechaEntregaPadron, 103),
    FechaRecepcionPadronP = CONVERT(varchar(10), m.FechaRecepcionPadronP, 103),
    chkPlacas = ISNULL(m.chkPlacas, 0),
    m.Origen,
    FechaPadron = CONVERT(varchar(10), m.FechaPadron, 103),
    m.AnoFiltro,
    m.ValorTAG,
    RutRepresentanteLegal = ISNULL(m.RutRepresentanteLegal, c.RutRepresentanteLegal),
    NombreRepresentanteLegal = ISNULL(m.NombreRepresentanteLegal, c.NombreRazonSocial),
    m.NroValija,
    m.EntregaValija,
    m.Sucursal,
    m.Ejecutivo
  FROM dbo.Maestro m
  -- Only the search by filters completes the data from Personas, as the original.
  LEFT JOIN dbo.Personas c ON @MaestroID = -1 AND c.Rut = m.RutCliente
  WHERE m.ClienteID = @ClienteID
    AND m.TipoSolicitudID = 'P'
    AND (
      (@MaestroID <> -1 AND m.MaestroID = @MaestroID)
      OR (@MaestroID = -1
          AND NOT (@NroFactura = -1 AND @RutEmisorDocumento = '-1' AND @PPU = '-1')
          AND (@NroFactura = -1 OR m.NroFactura = @NroFactura)
          AND (@RutEmisorDocumento = '-1' OR m.RutEmisorDocumento = @RutEmisorDocumento)
          AND (@PPU = '-1' OR m.PPU = @PPU))
    )
  ORDER BY m.MaestroID;
END
GO

GRANT EXECUTE ON OBJECT::dbo.spTraeDatosPrimeraInscripcion_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertPrimeraInscripcion TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spDeletePrimeraInscripcion TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spSelectDespacho TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertDespacho TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spSELValidaMotor TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spSELValidaChasis TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spDatosCargaDespacho TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.sp_selectObservacionesCorreo TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListaMarca TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListaModelosPorMarca TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spBuscaCodigoCIT TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spSelDatosPersona TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBEstado TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBObsEntrega TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBTipoVehiculo TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBUnidadCarga TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBCombustible TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBUnidadPotencia TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBCarroceria TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spCMBTipoDocumento TO rol_api_tramita;
GO
