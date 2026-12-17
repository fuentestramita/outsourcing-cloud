-- 029: crea dbo.spListaEntregas_v2: Reporte de Entregas (lstReporteEntrega.asp) con los mismos filtros que spListaEntregas, sin SQL dinámico, con columnas con nombre y paginación. No toca el SP original (lo usa el ASP).
--
-- Por qué: el original arma la consulta concatenando los parámetros (exec(@sql)) y devuelve dos
-- columnas sin nombre (las fechas convertidas), que el driver de Node no puede leer de forma confiable.
-- Igual que el original:
--   * Año de proceso: AnoCorrelativo o, si es nulo, el año de FechaDigitado (-1 = todos).
--   * "Fecha Recepcion" filtra por FechaCargaBanco (aunque la columna muestra FechaRecepcionBanco).
--   * Fechas comparadas por día (el original comparaba el texto dd/mm/aaaa, que ignora la hora).
--   * Orden: CorrelativoEntrega, AnoCorrelativo, PPU.
--   * @TieneListado se recibía pero no se usaba: no se incluye.
-- Diferencias: @Pagina / @TamanoPagina, Total (filas que cumplen el filtro) y MaestroID para
-- desempatar el orden.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spListaEntregas_v2
    @ClienteID        numeric(18, 0),
    @TipoSolicitudID  varchar(1),       -- '' = todos
    @AnoProceso       int,              -- -1 = todos
    @NroEntrega       numeric(18, 0),   -- -1 = todas
    @FechaEntrega     varchar(10),      -- dd/mm/aaaa, '' = sin filtro
    @FechaRecepcion   varchar(10),      -- dd/mm/aaaa, '' = sin filtro (FechaCargaBanco)
    @Pagina           int,
    @TamanoPagina     int
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

    DECLARE @Entrega datetime = CASE WHEN @FechaEntrega = '' THEN NULL ELSE CONVERT(datetime, @FechaEntrega, 103) END;
    DECLARE @Recepcion datetime = CASE WHEN @FechaRecepcion = '' THEN NULL ELSE CONVERT(datetime, @FechaRecepcion, 103) END;

    SELECT m.MaestroID,
           m.TipoSolicitudID,
           m.PPU,
           CONVERT(varchar(10), m.FechaRecepcionBanco, 103) AS FechaRecepcionBanco,
           m.NroFactura,
           m.NroOperacion,
           CONVERT(varchar(10), m.FechaEntrega, 103) AS FechaEntrega,
           m.CorrelativoEntrega,
           m.AnoCorrelativo,
           COUNT(*) OVER () AS Total
    FROM dbo.Maestro m
    WHERE m.ClienteID = @ClienteID
      AND (@TipoSolicitudID = '' OR m.TipoSolicitudID = @TipoSolicitudID)
      AND (@AnoProceso = -1 OR ISNULL(m.AnoCorrelativo, YEAR(m.FechaDigitado)) = @AnoProceso)
      AND (@NroEntrega = -1 OR m.CorrelativoEntrega = @NroEntrega)
      AND (@Entrega IS NULL OR (m.FechaEntrega >= @Entrega AND m.FechaEntrega < DATEADD(day, 1, @Entrega)))
      AND (@Recepcion IS NULL OR (m.FechaCargaBanco >= @Recepcion AND m.FechaCargaBanco < DATEADD(day, 1, @Recepcion)))
    ORDER BY m.CorrelativoEntrega, m.AnoCorrelativo, m.PPU, m.MaestroID
    OFFSET (@Pagina - 1) * @TamanoPagina ROWS FETCH NEXT @TamanoPagina ROWS ONLY
    OPTION (RECOMPILE);
END
GO
