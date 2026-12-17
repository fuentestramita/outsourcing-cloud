-- 034: crea dbo.spListadoValija_v2: Reporte Valija (lstReporteValija.asp) del cliente activo, y da EXECUTE al rol de la API. No toca el SP original (lo usa el ASP).
--
-- Por qué: spListadoValija no filtra por cliente (devuelve las Primera Inscripción de todos los
-- clientes), aunque home.asp exige elegir un cliente antes de abrir el reporte. Decisión del usuario
-- (2026-12-15): el sistema nuevo muestra solo las del cliente activo.
-- Igual que el original:
--   * Primera Inscripción (TipoSolicitudID = 'P') digitadas en las últimas 24 horas
--     (FechaDigitado > getdate() - 1).
--   * Mismas columnas, nombres y cálculos (DE = 'TRAMITA'; N° de operación o, si no hay, contrato;
--     PRODUCTO = 'TAG', 'PLACAS' o 'TAG / PLACAS').
-- Diferencias: @ClienteID; MaestroID para identificar la fila; orden por fecha de digitación (el
-- original no tenía ORDER BY y el orden quedaba al azar).
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spListadoValija_v2
    @ClienteID  numeric(18, 0)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        m.MaestroID,
        CONVERT(varchar(30), m.FechaDigitado, 103) AS FECHA,
        m.NroValija AS NROVALIJA,
        'TRAMITA' AS DE,
        m.Ejecutivo AS EJECUTIVO,
        m.Sucursal AS SUCURSAL,
        ISNULL(m.NroOperacion, m.NroContrato) AS NROOPERACION,
        m.PPU,
        m.NroPlacas AS NROPLACAS,
        CASE WHEN m.TieneTAG = 1 THEN 'TAG' ELSE '' END
          + CASE WHEN m.TieneTAG = 1 AND m.chkPlacas = 1 THEN ' / ' ELSE '' END
          + CASE WHEN m.chkPlacas = 1 THEN 'PLACAS' ELSE '' END AS PRODUCTO,
        m.CorrelativoEntrega AS CORRELATIVOENTREGA
    FROM dbo.Maestro m
    WHERE m.ClienteID = @ClienteID
      AND m.TipoSolicitudID = 'P'
      AND m.FechaDigitado > GETDATE() - 1
    ORDER BY m.FechaDigitado, m.MaestroID;
END
GO

GRANT EXECUTE ON OBJECT::dbo.spListadoValija_v2 TO rol_api_tramita;
GO
