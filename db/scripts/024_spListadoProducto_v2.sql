-- 024: crea dbo.spListadoProducto_v2: listado de Productos (lstProductos.asp) paginado en SQL, con el total de filas y columnas con nombre; lo usan la pantalla y las exportaciones a Excel y PRETT. Requiere 023. No toca spListadoProductoNEW ni spCantidadListadoProducto (los usa el ASP).
--
-- Por qué: el original devuelve ~205 columnas por posición (algunas repetidas o sin nombre útil),
-- necesita otro SP para el total y la página ASP lo llamaba concatenando texto.
-- Igual que el original:
--   * Filas de fnProductoFiltro_v2 (ver 023), numeradas por PPU y MaestroID; la página se ordena
--     por CorrelativoEntrega, AnoCorrelativo y PPU.
--   * Mismas columnas calculadas (estado de alzamiento, estado y N° de operación de Mera Tenencia,
--     estado de Primera, N° de documento de Primera, fechas de entrega como texto dd/mm/aaaa).
--   * Las columnas con nombre engañoso del original conservan su contenido, con nombre propio:
--     Observaciones = Maestro.Comentario; AutorizanteDocumento = notario del registro;
--     FechaRecepcionPlaca = FechaEntrega; FechaEntregaPlaca = FechaEntregaCorreo.
-- Diferencias:
--   * Una llamada con Total; solo las columnas que usan la pantalla y las exportaciones.
--   * @TamanoPagina hasta 5000 (exportaciones por bloques).
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spListadoProducto_v2
    @ClienteID         numeric(18, 0),
    @TipoSolicitudID   varchar(1),
    @PPU               varchar(8),
    @NroOperacion      varchar(15),
    @DigitacionDesde   varchar(10),
    @DigitacionHasta   varchar(10),
    @IngresoRnvmDesde  varchar(10),
    @IngresoRnvmHasta  varchar(10),
    @RecepcionDesde    varchar(10),
    @RecepcionHasta    varchar(10),
    @CargaBancoDesde   varchar(10),
    @CargaBancoHasta   varchar(10),
    @Estados           varchar(800),
    @NroSolicitud      numeric(18, 0),
    @CorrelativoDesde  numeric(18, 0),
    @CorrelativoHasta  numeric(18, 0),
    @Origen            varchar(50),
    @AnosProceso       varchar(800),
    @Rut               varchar(13),
    @CorrelativoCarga  smallint,
    @Tag               bit,
    @SolicitaDespacho  bit,
    @ChkRut            bit,
    @ChkEC             bit,
    @ChkF88            bit,
    @NroDocumento      numeric(18, 0),
    @SLA               varchar(10),
    @Pagina            int,
    @TamanoPagina      int
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

    WITH filtrado AS (
        SELECT m.MaestroID, m.PPU, COUNT(*) OVER () AS Total
        FROM dbo.fnProductoFiltro_v2(@ClienteID, @TipoSolicitudID, @PPU, @NroOperacion,
                                     @DigitacionDesde, @DigitacionHasta, @IngresoRnvmDesde,
                                     @IngresoRnvmHasta, @RecepcionDesde, @RecepcionHasta,
                                     @CargaBancoDesde, @CargaBancoHasta, @Estados, @NroSolicitud,
                                     @CorrelativoDesde, @CorrelativoHasta, @Origen, @AnosProceso,
                                     @Rut, @CorrelativoCarga, @Tag, @SolicitaDespacho, @ChkRut,
                                     @ChkEC, @ChkF88, @NroDocumento, @SLA) f
        JOIN dbo.Maestro m ON m.MaestroID = f.MaestroID
    ),
    pagina AS (
        SELECT MaestroID, Total,
               ROW_NUMBER() OVER (ORDER BY PPU, MaestroID) AS Fila
        FROM filtrado
        ORDER BY PPU, MaestroID
        OFFSET (@Pagina - 1) * @TamanoPagina ROWS FETCH NEXT @TamanoPagina ROWS ONLY
    )
    SELECT p.Total,
           m.MaestroID,
           m.TipoSolicitudID,
           ts.TipoSolicitud,
           m.PPU,
           m.NroOperacion,
           m.Origen,
           m.Material,
           m.Folio,
           m.Oficina,
           m.NroSolicitudRNVM,
           e.Estado,
           m.ObservacionID,
           m.NroFactura,
           m.NroDocumento,
           m.CorrelativoEntrega,
           m.AnoCorrelativo,
           m.AnoFiltro,
           ISNULL(m.CorrelativoCarga, 0) AS CorrelativoCarga,
           m.SLA,
           m.ClaveCorreo,
           m.CodigoDespachoCorreo,
           m.Contacto,
           m.TelefonoContacto,
           m.EmailContacto,
           m.Comentario AS Observaciones,
           -- Fechas
           m.FechaRecepcionBanco,
           m.FechaIngresoRNVM,
           m.FechaSolicitudRNVM,
           m.FechaDigitado,
           m.FechaAlerta,
           m.FechaAnotacion,
           m.FechaDocumento,
           m.FechaCargaBanco,
           m.FechaCargaLimbo,
           m.FechaSolicitudBanco,
           m.FechaIngresoTag,
           m.FechaRecepcionPadron,
           m.VctoCtoL,
           CONVERT(varchar(10), m.FechaEntregaCorreo, 103) AS FechaEntregaCorreo,
           CONVERT(varchar(10), m.FechaEntrega, 103) AS FechaRecepcionPlaca,
           CONVERT(varchar(10), m.FechaEntregaPadron, 103) AS FechaEntregaPadron,
           CONVERT(varchar(10), m.FechaAceptado, 103) AS FechaAceptado,
           -- Estados de otros productos (mismas funciones que el original)
           dbo.fDevuelveVariosEstadosAlzamientoPPU('A', m.ClienteID, m.PPU) AS EstadoAlzamiento,
           ISNULL(dbo.spTraeEstadoMT('M', m.ClienteID, m.PPU, NULL),
                  dbo.spTraeEstadoMT('M', m.ClienteID, m.PPU, m.NroOperacion)) AS EstadoMT,
           dbo.spTraeNroOperacionPorOperacion('M', m.NroOperacion, m.ClienteID) AS NroOperacionMT,
           dbo.spTraeEstadoMT('P', m.ClienteID, m.PPU, NULL) AS EstadoPrimera,
           dbo.spTraeOPPorOP('P', m.ClienteID, m.NroOperacion) AS NroOperacionPrimeraOP,
           dbo.spTraeNroOperacionPPU('T', m.PPU, m.ClienteID) AS NroOperacionTR,
           pri.NroDocumentoPrimera,
           -- Factura y documento
           m.RutEmisorDocumento,
           m.RazonSocialProveedor,
           m.LugarDocumento,
           m.AvaluoFiscal,
           m.DerechoMunicipal,
           m.PrecioVenta,
           n.Notario,
           n.Notario AS AutorizanteDocumento,
           td.TipoDocumento,
           m.NaturalezaAdquisicion,
           m.Tribunal,
           m.AnoCausa,
           -- Personas
           m.RutCliente,
           m.RazonSocialCliente,
           m.RutPropietarioActual,
           m.NombreRazonSocialPropietarioActual,
           m.RutAdquirente,
           m.NombreRazonSocialAdquirente,
           m.DireccionAdquirente,
           m.NumeroDireccionAdquirente,
           m.ComplementoDireccionAdquirente,
           m.ComunaAdquirente,
           m.CiudadAdquirente,
           m.RutMeroTenedor,
           m.NombreRazonSocialMeroTenedor,
           tmt.TituloMeraTenencia,
           cmt.CalidadMeroTenedor,
           m.RutSolicitante,
           m.TelefonoSolicitante,
           m.RutRepresentanteLegal,
           m.NombreRepresentanteLegal,
           m.DomicilioCliente,
           m.NumDomicilioCliente,
           m.ComplementoCliente,
           m.ComunaCliente,
           m.CiudadCliente,
           m.Ejecutivo,
           m.Sucursal,
           m.NroValija,
           m.NroBienes,
           m.PreTransRUTProActual,
           -- Vehículo
           tv.TipoVehiculo,
           ma.Marca,
           mo.Modelo,
           m.Color,
           m.AnoFabricacion,
           m.NroMotor,
           m.NroChasis,
           m.NroSerieVIN,
           m.NroVIN,
           m.NroPuertas,
           m.NroAsientos,
           m.Carga,
           uc.UnidadCarga,
           m.PesoBruto,
           up.UnidadCarga AS UnidadPeso,
           m.Traccion,
           m.PotenciaMotor,
           upo.UnidadPotencia,
           ca.Carroceria,
           m.OtraCarroceria,
           m.NroEjesDisponibles,
           m.DVPPU,
           m.DescripcionBien,
           -- Alzamiento
           m.TieneInscripcionOriginal,
           m.AnotacionMeraTenencia,
           m.AnotacionProhibiciones,
           m.DeclaracionJurada,
           m.MandatoCiaSeguro,
           m.CopiaContratoLeasing,
           -- PRETT
           m.CodigoMoneda,
           m.ValorCuota,
           m.Iva,
           m.EstadoOperacion,
           m.Limitaciones,
           m.ZonaFranca,
           m.MeraTenencia,
           m.RechazoPrimera,
           -- Marcas y valores
           m.TieneTAG,
           m.F88,
           m.ValorF88,
           m.ValorInscripcion,
           m.ValorTramita,
           m.ValorNotaria,
           m.ValorTransferencia,
           m.ValorCAV,
           m.ValorAlzamientoTransferencia,
           m.ValorAnotacion,
           m.ValordespachoCorreo AS ValorDespachoCorreo,
           m.ImpuestoTGR,
           oc.Observacion AS ObservacionCorreo
    FROM pagina p
    JOIN dbo.Maestro m ON m.MaestroID = p.MaestroID
    JOIN dbo.Estado e ON e.EstadoID = m.EstadoRNVMID
    LEFT JOIN dbo.TipoSolicitud ts ON ts.TipoSolicitudID = m.TipoSolicitudID
    LEFT JOIN dbo.Marcas ma ON ma.MarcaID = m.MarcaID
    LEFT JOIN dbo.Modelos mo ON mo.ModeloID = m.ModeloID AND mo.MarcaID = ma.MarcaID
    LEFT JOIN dbo.TipoVehiculo tv ON tv.TipoVehiculoID = m.TipoVehiculoID
    LEFT JOIN dbo.TipoDocumento td ON td.TipoDocumentoID = m.TipoDocumentoID
    LEFT JOIN dbo.Notarios n ON n.NotarioID = m.NotarioID
    LEFT JOIN dbo.UnidadCarga uc ON uc.UnidadCargaID = m.UnidadCargaID
    LEFT JOIN dbo.UnidadCarga up ON up.UnidadCargaID = m.UnidadPesoID
    LEFT JOIN dbo.UnidadPotencia upo ON upo.UnidadPotenciaID = m.UnidadPotenciaID
    LEFT JOIN dbo.Carroceria ca ON ca.CarroceriaID = m.CarroceriaID
    LEFT JOIN dbo.TituloMeraTenencia tmt ON tmt.TituloMeraTenenciaID = m.TituloMeraTenenciaID
    LEFT JOIN dbo.CalidadMeroTenedor cmt ON cmt.CalidadMeroTenedorID = m.CalidadMeraTenenciaID
    LEFT JOIN dbo.ObservacionesCorreo oc ON oc.ObservacionCorreoID = m.ObservacionCorreoID
    -- Igual que el original: una sola fila de Primera Inscripción con factura (TOP 1 sin orden).
    LEFT JOIN (SELECT TOP 1 m2.PPU, m2.NroFactura AS NroDocumentoPrimera, m2.ClienteID
               FROM dbo.Maestro m2
               WHERE m2.TipoSolicitudID = 'P' AND m2.NroFactura IS NOT NULL) pri
           ON pri.PPU = m.PPU AND pri.ClienteID = m.ClienteID AND m.TipoSolicitudID <> 'P'
    ORDER BY m.CorrelativoEntrega, m.AnoCorrelativo, m.PPU, p.Fila
    OPTION (RECOMPILE);
END
GO
