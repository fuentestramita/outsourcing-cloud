-- 018: crea dbo.spListadoControlPago_v2: listado de Control de pagos paginado en SQL, con el total de filas y los totales de reembolso y servicios. Requiere 017. No toca spListadoControlPago (lo usa el ASP).
--
-- Por qué: el original devuelve ~175 columnas de todas las filas (72.000 en el cliente con más
-- datos, ~22 s) y calcula por fila funciones que la pantalla no muestra. Este devuelve solo las
-- columnas de la pantalla y de las exportaciones, una página a la vez (~0,3 s medido).
-- Igual que el original:
--   * Filtros de fnControlPagoFiltro_v2 (ver 017), orden por PPU.
--   * Datos de pago de vwControlPago (reembolso y cobro de servicios).
--   * Totales de la pantalla: con Mera Tenencia, reembolso = suma de ValorAnotacion; con los demás
--     productos, suma de ValorTransferencia, ValorNotaria, ValorCAV, ValordespachoCorreo,
--     ValorAlzamientoTransferencia y ValorInscripcion. Servicios = suma de ValorTramita.
-- Diferencias:
--   * Orden PPU y luego MaestroID, para que las páginas no repitan ni salten filas.
--   * Total, TotalReembolso y TotalServicios en columnas (iguales en todas las filas).
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spListadoControlPago_v2
    @ClienteID        numeric(18, 0),
    @TipoSolicitudID  varchar(1),
    @AnoProceso       int,
    @PPU              varchar(8),
    @NroOperacion     varchar(15),
    @RecepcionDesde   varchar(10),
    @RecepcionHasta   varchar(10),
    @CorrelativoDesde int,
    @CorrelativoHasta int,
    @EntregaDesde     varchar(10),
    @EntregaHasta     varchar(10),
    @Pagina           int,
    @TamanoPagina     int
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

    WITH filtrado AS (
        SELECT m.MaestroID,
               m.PPU,
               COUNT(*) OVER () AS Total,
               SUM(CASE WHEN @TipoSolicitudID = 'M' THEN ISNULL(m.ValorAnotacion, 0)
                        ELSE ISNULL(m.ValorTransferencia, 0) + ISNULL(m.ValorNotaria, 0)
                           + ISNULL(m.ValorCAV, 0) + ISNULL(m.ValordespachoCorreo, 0)
                           + ISNULL(m.ValorAlzamientoTransferencia, 0) + ISNULL(m.ValorInscripcion, 0)
                   END) OVER () AS TotalReembolso,
               SUM(ISNULL(m.ValorTramita, 0)) OVER () AS TotalServicios
        FROM dbo.fnControlPagoFiltro_v2(@ClienteID, @TipoSolicitudID, @AnoProceso, @PPU, @NroOperacion,
                                        @RecepcionDesde, @RecepcionHasta, @CorrelativoDesde,
                                        @CorrelativoHasta, @EntregaDesde, @EntregaHasta) f
        JOIN dbo.Maestro m ON m.MaestroID = f.MaestroID
    ),
    pagina AS (
        SELECT *
        FROM filtrado
        ORDER BY PPU, MaestroID
        OFFSET (@Pagina - 1) * @TamanoPagina ROWS FETCH NEXT @TamanoPagina ROWS ONLY
    )
    SELECT m.MaestroID,
           m.Origen,
           CONVERT(varchar(10), m.FechaRecepcionBanco, 103) AS FechaRecepcionBanco,
           CONVERT(varchar(10), m.FechaCargaLimbo, 103) AS FechaCargaLimbo,
           m.TipoSolicitudID,
           ts.TipoSolicitud,
           m.NroOperacion,
           m.Material,
           m.PPU,
           m.RutCliente,
           m.RutAdquirente,
           m.RutMeroTenedor,
           e.Estado,
           m.Folio,
           m.CorrelativoEntrega,
           m.AnoCorrelativo,
           cp.NroDoctoReembolso,
           cp.PeriodoEntregaGastos,
           cp.FechaDepositoReembolso,
           cp.MontoReemBolso AS MontoReembolso,
           cp.NroFacturaCobro,
           cp.PeriodoEntregaCobro,
           cp.NroDoctoPagoCobro,
           cp.FechaDepositoCobro,
           cp.MontoFacturaCobro,
           m.ValorTramita,
           m.ValorInscripcion,
           m.ValorTransferencia,
           m.ValorNotaria,
           m.ValorCAV,
           m.ValordespachoCorreo AS ValorDespachoCorreo,
           m.ValorAlzamientoTransferencia,
           m.ValorAnotacion,
           p.Total,
           p.TotalReembolso,
           p.TotalServicios
    FROM pagina p
    JOIN dbo.Maestro m ON m.MaestroID = p.MaestroID
    LEFT JOIN dbo.TipoSolicitud ts ON ts.TipoSolicitudID = m.TipoSolicitudID
    LEFT JOIN dbo.Estado e ON e.EstadoID = m.EstadoRNVMID
    LEFT JOIN dbo.vwControlPago cp ON cp.MaestroID = m.MaestroID
    ORDER BY p.PPU, p.MaestroID
    OPTION (RECOMPILE);
END
GO
