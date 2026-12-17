-- 020: crea dbo.spGrabaCobros_v2: asigna el cobro de servicios (factura, período, documento de pago, fecha de depósito y monto) a todos los registros que muestra el listado de Control de pagos con los mismos filtros. Requiere 017. No toca spGrabaCobros (lo usa el ASP).
--
-- Por qué: mismos defectos que spGrabaReembolso (ver 019): borrado e inserción con filtros
-- distintos, filas duplicadas por las uniones del INSERT y fechas vacías como 01/01/1900.
-- Igual que el original:
--   * Reemplaza el cobro (TipoControl 'C') de cada registro: borra el anterior e inserta uno nuevo.
--   * Tipos de los datos: factura y documento de pago numéricos de hasta 10 dígitos, período de
--     hasta 10 caracteres (el ASP solo permite dígitos en el documento de pago).
--   * @Status = cantidad de registros asignados.
-- Diferencias:
--   * Mismo filtro que el listado (fnControlPagoFiltro_v2), una fila por registro, en una transacción.
--   * Valores vacíos quedan NULL.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spGrabaCobros_v2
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
    @NroFactura       decimal(10, 0),  -- NULL = vacío
    @PeriodoEntrega   varchar(10),     -- '' = vacío
    @NroDoctoPago     decimal(10, 0),  -- NULL = vacío
    @FechaDeposito    varchar(10),     -- dd/mm/aaaa, '' = vacía
    @Monto            decimal(12, 2),  -- NULL = vacío
    @Status           int OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @ids TABLE (MaestroID numeric(18, 0) PRIMARY KEY);

    BEGIN TRANSACTION;

    INSERT INTO @ids (MaestroID)
    SELECT MaestroID
    FROM dbo.fnControlPagoFiltro_v2(@ClienteID, @TipoSolicitudID, @AnoProceso, @PPU, @NroOperacion,
                                    @RecepcionDesde, @RecepcionHasta, @CorrelativoDesde,
                                    @CorrelativoHasta, @EntregaDesde, @EntregaHasta)
    OPTION (RECOMPILE);

    DELETE cp
    FROM dbo.ControlPago cp
    JOIN @ids i ON i.MaestroID = cp.MaestroID
    WHERE cp.TipoControl = 'C';

    INSERT INTO dbo.ControlPago
        (TipoControl, MaestroID, NroFacturaCobro, PeriodoEntregaCobro, NroDoctoPagoCobro,
         FechaDepositoCobro, MontoFacturaCobro)
    SELECT 'C',
           MaestroID,
           @NroFactura,
           NULLIF(@PeriodoEntrega, ''),
           CONVERT(varchar(20), @NroDoctoPago),
           CASE WHEN @FechaDeposito = '' THEN NULL ELSE CONVERT(datetime, @FechaDeposito, 103) END,
           @Monto
    FROM @ids;

    SET @Status = @@ROWCOUNT;

    COMMIT TRANSACTION;
END
GO
