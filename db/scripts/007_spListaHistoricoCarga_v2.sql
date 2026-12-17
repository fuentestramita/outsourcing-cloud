-- 007: crea dbo.spListaHistoricoCarga_v2: mismos filtros que spListaHistoricoCarga, con columnas con nombre propio y paginación en SQL. No toca el SP original (lo usa el ASP).
--
-- Por qué: el original devuelve dos columnas llamadas PPU y una sin nombre (el driver de Node no las
-- puede leer de forma confiable) y devuelve todas las filas: hay clientes con millones de registros en
-- un solo año (HistoricoCarga tiene ~18,8 millones de filas). Necesita el índice de 008 para responder rápido.
-- Diferencias con el original:
--   * Columnas: PPUCarga, PPUEntrega, CorrelativoEntrega, AnoCorrelativo, FechaEntrega, Total (filas que
--     cumplen el filtro) y HistoricoCargaID.
--   * @Pagina / @TamanoPagina: primero se filtra y pagina HistoricoCarga y después se buscan en Maestro
--     los datos de entrega de las filas de la página.
--   * @AnoProceso es obligatorio (el original acepta -1 = todos, inviable con este volumen).
--   * Si una carga coincide con más de una fila de Maestro, se muestra una sola (la de MaestroID mayor);
--     el original repetía la carga.
--   * El cruce con Maestro filtra también por ClienteID (el original no lo hacía y podía mostrar la
--     entrega de otro cliente con el mismo producto, N° de operación y N° de factura).
--   * Orden por la fecha real de carga: el original ordena por el texto "dd/mm/aaaa - hh:mm:ss"
--     (el alias FechaCarga), que no queda en orden cronológico.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spListaHistoricoCarga_v2
    @ClienteID        smallint,
    @TipoSolicitudID  varchar(1),       -- '' = todos
    @AnoProceso       int,              -- año de carga
    @PPU              varchar(10),      -- '' = todas (PPU de la entrega, como el original)
    @NroOperacion     varchar(15),      -- '-1' = todas
    @NroFactura       numeric(18, 0),   -- -1 = todas
    @FechaCarga       varchar(10),      -- dd/mm/aaaa, '' = sin filtro
    @FechaCargaFin    varchar(10),      -- dd/mm/aaaa
    @CorrelativoCarga int,              -- -1 = todos
    @Pagina           int,
    @TamanoPagina     int
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

    DECLARE @Desde datetime = CASE WHEN @FechaCarga = '' THEN NULL ELSE CONVERT(datetime, @FechaCarga, 103) END;
    DECLARE @Hasta datetime = CASE WHEN @FechaCarga = '' THEN NULL
                                   ELSE DATEADD(day, 1, CONVERT(datetime, @FechaCargaFin, 103)) END;

    WITH filtradas AS (
        SELECT hc.HistoricoCargaID, hc.FechaCarga, hc.TipoSolicitudID, hc.PPU, hc.NroOperacion, hc.NroFactura
        FROM dbo.HistoricoCarga hc
        WHERE hc.ClienteID = @ClienteID
          AND hc.AnoCarga = @AnoProceso
          AND (@NroOperacion = '-1' OR hc.NroOperacion = @NroOperacion)
          AND (@NroFactura = -1 OR hc.NroFactura = @NroFactura)
          AND (@TipoSolicitudID = '' OR hc.TipoSolicitudID = @TipoSolicitudID)
          AND (@Desde IS NULL OR (hc.FechaCarga >= @Desde AND hc.FechaCarga < @Hasta))
          AND ((@PPU = '' AND @CorrelativoCarga = -1) OR EXISTS (
                SELECT 1
                FROM dbo.Maestro m
                WHERE m.ClienteID = @ClienteID
                  AND m.TipoSolicitudID = hc.TipoSolicitudID
                  AND m.NroOperacion = hc.NroOperacion
                  AND m.NroFactura = hc.NroFactura
                  AND m.AnoCorrelativo = @AnoProceso
                  AND (@PPU = '' OR m.PPU = @PPU)
                  AND (@CorrelativoCarga = -1 OR ISNULL(m.CorrelativoCarga, 0) = @CorrelativoCarga)))
    ),
    pagina AS (
        SELECT f.*, COUNT(*) OVER () AS Total
        FROM filtradas f
        ORDER BY f.FechaCarga DESC, f.TipoSolicitudID, f.NroOperacion, f.HistoricoCargaID
        OFFSET (@Pagina - 1) * @TamanoPagina ROWS FETCH NEXT @TamanoPagina ROWS ONLY
    )
    SELECT p.HistoricoCargaID,
           p.TipoSolicitudID,
           ts.TipoSolicitud,
           p.PPU AS PPUCarga,
           CONVERT(varchar(10), p.FechaCarga, 103) + ' ' + CONVERT(varchar(8), p.FechaCarga, 108) AS FechaCarga,
           p.NroOperacion,
           p.NroFactura,
           m.CorrelativoCarga,
           m.PPU AS PPUEntrega,
           m.CorrelativoEntrega,
           m.AnoCorrelativo,
           CONVERT(varchar(10), m.FechaEntrega, 103) AS FechaEntrega,
           p.Total
    FROM pagina p
    LEFT JOIN dbo.TipoSolicitud ts ON ts.TipoSolicitudID = p.TipoSolicitudID
    OUTER APPLY (
        SELECT TOP (1) m.PPU, m.CorrelativoEntrega, m.AnoCorrelativo, m.FechaEntrega, m.CorrelativoCarga
        FROM dbo.Maestro m
        WHERE m.ClienteID = @ClienteID
          AND m.TipoSolicitudID = p.TipoSolicitudID
          AND m.NroOperacion = p.NroOperacion
          AND m.NroFactura = p.NroFactura
          AND m.AnoCorrelativo = @AnoProceso
          AND (@PPU = '' OR m.PPU = @PPU)
          AND (@CorrelativoCarga = -1 OR ISNULL(m.CorrelativoCarga, 0) = @CorrelativoCarga)
        ORDER BY m.MaestroID DESC
    ) m
    ORDER BY p.FechaCarga DESC, p.TipoSolicitudID, p.NroOperacion, p.HistoricoCargaID
    OPTION (RECOMPILE);
END
GO
