-- 038: crea dbo.spListaDocumentosChileExpress_v2 (Genera Excel ChileExpress, vwChileExpress.asp) y da EXECUTE al rol de la API. No toca el SP original (lo usa el ASP).
--
-- Por qué: spListaDocumentosChileExpress devuelve PRODUCTO (1), SERVICIO (3) y PESO (0,5) como
-- columnas sin nombre; el driver de la API las junta en una sola (CLAUDE.md §5.6).
-- Igual que el original: documentos con ChileExpress = 1 de todos los clientes (decisión del
-- usuario, 2026-12-16), mismos valores fijos y mismas columnas.
-- Diferencias: columnas con el nombre del encabezado del Excel del ASP; orden por
-- MaestroDocumentoID (el original no tenía ORDER BY y el orden quedaba al azar).
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spListaDocumentosChileExpress_v2
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

    SELECT
        1 AS PRODUCTO,
        3 AS SERVICIO,
        d.ComunaCliente AS DESTINO,
        0.5 AS PESO,
        d.RazonSocialCliente AS DESTINATARIO,
        d.DireccionCliente AS CALLE,
        d.NumeroDireccionCliente AS NUMERO,
        d.ComplementoDireccionCliente AS COMPLEMENTO,
        d.NroOperacion AS REFERENCIA
    FROM dbo.MaestroDocumentos d
    WHERE d.ChileExpress = 1
    ORDER BY d.MaestroDocumentoID;
END
GO

GRANT EXECUTE ON OBJECT::dbo.spListaDocumentosChileExpress_v2 TO rol_api_tramita;
GO
