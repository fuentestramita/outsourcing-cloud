-- 033: crea dbo.spListaDiasDigitacion_v2: Reporte de Digitación (lstReporteDigitacion.asp) con el mismo resultado que spListaDiasDigitacion, paginado en SQL, y da EXECUTE al rol de la API. No toca el SP original (lo usa el ASP).
--
-- Por qué: el original devuelve todo el rango de fechas (en la BD local, un año son ~26.000 filas y
-- 2008 a hoy ~500.000, 5,4 s), y la API tendría que cargarlo entero en memoria para mostrar una página.
-- Igual que el original:
--   * Solo sesiones con duración (datediff en minutos > 0).
--   * Día de inicio >= @FechaInicio y día de fin <= @FechaFin (fechas dd/mm/aaaa, estilo 103). Se
--     escribe como rango de fecha y hora, que da las mismas filas sin convertir cada fila a texto.
--   * Agrupa por usuario, pantalla, equipo, día y hora de inicio; suma los minutos en Horas y Minutos.
--   * Orden: Nombre, día como texto dd/mm/aaaa (como el original), hora y pantalla.
--   * Lectura sin bloqueos (READ UNCOMMITTED), como el original: la tabla se escribe todo el tiempo.
-- Diferencias: @Pagina / @TamanoPagina, Total (filas del rango) y HostName para desempatar el orden.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spListaDiasDigitacion_v2
    @FechaInicio   varchar(10),   -- dd/mm/aaaa
    @FechaFin      varchar(10),   -- dd/mm/aaaa
    @Pagina        int,
    @TamanoPagina  int
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

    DECLARE @Desde datetime = CONVERT(datetime, @FechaInicio, 103);
    DECLARE @Hasta datetime = DATEADD(day, 1, CONVERT(datetime, @FechaFin, 103));

    WITH Sesiones AS (
        SELECT
            u.Nombre,
            d.Formulario,
            CONVERT(varchar(30), d.FechaHora, 103) AS Fecha,
            SUM(DATEDIFF(mi, d.FechaHora, d.FechaHoraFin)) AS TotalMinutos,
            CONVERT(varchar(30), d.FechaHora, 108) AS Hora,
            d.HostName
        FROM dbo.Digitacion d
        JOIN dbo.Users u ON u.UserID = d.UserID
        WHERE DATEDIFF(mi, d.FechaHora, d.FechaHoraFin) > 0
          AND d.FechaHora >= @Desde
          AND d.FechaHoraFin < @Hasta
        GROUP BY u.Nombre, d.Formulario, d.HostName,
                 CONVERT(varchar(30), d.FechaHora, 103), CONVERT(varchar(30), d.FechaHora, 108)
    )
    SELECT
        Nombre,
        Formulario,
        Fecha,
        TotalMinutos / 60 AS Horas,
        TotalMinutos - (TotalMinutos / 60) * 60 AS Minutos,
        Hora,
        HostName,
        COUNT(*) OVER () AS Total
    FROM Sesiones
    ORDER BY Nombre, Fecha, Hora, Formulario, HostName
    OFFSET (@Pagina - 1) * @TamanoPagina ROWS
    FETCH NEXT @TamanoPagina ROWS ONLY;
END
GO

GRANT EXECUTE ON OBJECT::dbo.spListaDiasDigitacion_v2 TO rol_api_tramita;
GO
