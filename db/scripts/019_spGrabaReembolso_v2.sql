-- 019: crea dbo.spGrabaReembolso_v2: asigna el reembolso de gastos (documento, fecha de depósito, monto y período) a todos los registros que muestra el listado de Control de pagos con los mismos filtros. Requiere 017. No toca spGrabaReembolso (lo usa el ASP).
--
-- Por qué: el original borra con un filtro y vuelve a insertar con otro (año de proceso distinto y
-- sin fecha de entrega en el borrado), así que podía perder registros; además el INSERT se une a
-- ControlPago y a los alzamientos de la misma PPU, lo que podía duplicar filas, y una fecha vacía
-- quedaba como 01/01/1900.
-- Igual que el original:
--   * Reemplaza el reembolso (TipoControl 'R') de cada registro: borra el anterior e inserta uno nuevo.
--   * @Status = cantidad de registros asignados.
-- Diferencias:
--   * Mismo filtro que el listado (fnControlPagoFiltro_v2), una fila por registro, en una transacción.
--   * Valores vacíos quedan NULL.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spGrabaReembolso_v2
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
    @NroDocto         decimal(10, 0),  -- NULL = vacío
    @FechaDeposito    varchar(10),     -- dd/mm/aaaa, '' = vacía
    @Monto            decimal(12, 2),  -- NULL = vacío
    @PeriodoEntrega   varchar(20),     -- '' = vacío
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
    WHERE cp.TipoControl = 'R';

    INSERT INTO dbo.ControlPago
        (TipoControl, MaestroID, NroDoctoReembolso, FechaDepositoReembolso, MontoReembolso, PeriodoEntregaGastos)
    SELECT 'R',
           MaestroID,
           @NroDocto,
           CASE WHEN @FechaDeposito = '' THEN NULL ELSE CONVERT(datetime, @FechaDeposito, 103) END,
           @Monto,
           NULLIF(@PeriodoEntrega, '')
    FROM @ids;

    SET @Status = @@ROWCOUNT;

    COMMIT TRANSACTION;
END
GO
