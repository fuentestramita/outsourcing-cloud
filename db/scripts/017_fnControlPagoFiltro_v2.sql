-- 017: crea dbo.fnControlPagoFiltro_v2: los registros de Maestro que cumplen los filtros de Control de pagos. La usan el listado (018) y las asignaciones (019 y 020), así las tres operaciones trabajan exactamente sobre las mismas filas.
--
-- Por qué: en los SP originales el listado (spListadoControlPago) y las asignaciones
-- (spGrabaReembolso, spGrabaCobros) repiten el filtro con diferencias: las asignaciones calculan el
-- año de proceso sin FechaCargaBanco y borran sin el filtro de fecha de entrega, así que podían
-- borrar registros que luego no volvían a insertar. No toca los SP originales (los usa el ASP).
-- Igual que el listado original:
--   * Cliente obligatorio; producto (TipoSolicitudID), PPU y N° de operación exactos.
--   * Año de proceso: AnoCorrelativo, o el año de FechaCargaBanco, o el de FechaDigitado.
--   * N° de entrega (CorrelativoEntrega) entre "desde" y "hasta".
-- Diferencias:
--   * Cada límite (desde/hasta) es independiente; '' o -1 = sin límite. El original trataba una
--     fecha vacía como "hoy" y, en fecha de entrega, sin fecha inicial ignoraba la final.
--   * Las fechas "hasta" incluyen el día completo (FechaEntrega guarda hora).
--   * Con un límite de fecha, los registros sin esa fecha no se incluyen.
SET NOCOUNT ON;
GO

CREATE OR ALTER FUNCTION dbo.fnControlPagoFiltro_v2
(
    @ClienteID        numeric(18, 0),
    @TipoSolicitudID  varchar(1),   -- '' = todos los productos
    @AnoProceso       int,          -- -1 = todos los años
    @PPU              varchar(8),   -- '' = todas
    @NroOperacion     varchar(15),  -- '' = todas
    @RecepcionDesde   varchar(10),  -- dd/mm/aaaa, '' = sin límite (FechaRecepcionBanco)
    @RecepcionHasta   varchar(10),
    @CorrelativoDesde int,          -- -1 = sin límite (CorrelativoEntrega)
    @CorrelativoHasta int,
    @EntregaDesde     varchar(10),  -- dd/mm/aaaa, '' = sin límite (FechaEntrega)
    @EntregaHasta     varchar(10)
)
RETURNS TABLE
AS
RETURN
    SELECT m.MaestroID
    FROM dbo.Maestro m
    WHERE m.ClienteID = @ClienteID
      AND (@TipoSolicitudID = '' OR m.TipoSolicitudID = @TipoSolicitudID)
      AND (@AnoProceso = -1
           OR ISNULL(m.AnoCorrelativo, ISNULL(YEAR(m.FechaCargaBanco), YEAR(m.FechaDigitado))) = @AnoProceso)
      AND (@PPU = '' OR m.PPU = @PPU)
      AND (@NroOperacion = '' OR m.NroOperacion = @NroOperacion)
      AND (@RecepcionDesde = '' OR m.FechaRecepcionBanco >= CONVERT(datetime, @RecepcionDesde, 103))
      AND (@RecepcionHasta = ''
           OR m.FechaRecepcionBanco < DATEADD(day, 1, CONVERT(datetime, @RecepcionHasta, 103)))
      AND (@CorrelativoDesde = -1 OR m.CorrelativoEntrega >= @CorrelativoDesde)
      AND (@CorrelativoHasta = -1 OR m.CorrelativoEntrega <= @CorrelativoHasta)
      AND (@EntregaDesde = '' OR m.FechaEntrega >= CONVERT(datetime, @EntregaDesde, 103))
      AND (@EntregaHasta = ''
           OR m.FechaEntrega < DATEADD(day, 1, CONVERT(datetime, @EntregaHasta, 103)));
GO
