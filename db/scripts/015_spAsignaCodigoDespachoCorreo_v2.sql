-- 015: crea dbo.spAsignaCodigoDespachoCorreo_v2: asigna el código ChileExpress a los documentos elegidos sin SQL dinámico y desmarca "Excel ChilExpress", en una transacción. No toca el SP original (lo usa el ASP).
--
-- Por qué: el original arma un UPDATE concatenando @ClaveCorreo y la lista de IDs y lo ejecuta con
-- exec(@str): cualquier comilla en el código rompe la sentencia o permite inyectar SQL.
-- Hace lo mismo que el ASP al pulsar "Asignar" (vwDocumentos.asp):
--   1. ClaveCorreo = @ClaveCorreo y estadoEntregaCorreo = 1 en los documentos de la lista
--      (spAsignaCodigoDespachoCorreo).
--   2. ChileExpress = 0 en TODA la tabla (spuDesmarcaExcelChileExpress), decisión del usuario
--      del 2026-12-15. Solo se escriben las filas que no están ya en 0.
-- @MaestroDocumentoIDs: IDs separados por coma ("15,16,20"). Requiere nivel de compatibilidad 130 o
-- más (STRING_SPLIT); la BD está en 150. @Status = documentos actualizados en el paso 1.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spAsignaCodigoDespachoCorreo_v2
    @MaestroDocumentoIDs varchar(8000),
    @ClaveCorreo         varchar(50),
    @Status              int OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;

    UPDATE d
    SET d.ClaveCorreo = @ClaveCorreo,
        d.estadoEntregaCorreo = 1
    FROM dbo.MaestroDocumentos d
    WHERE d.MaestroDocumentoID IN (
        SELECT TRY_CONVERT(numeric(18, 0), LTRIM(RTRIM(s.value)))
        FROM STRING_SPLIT(@MaestroDocumentoIDs, ',') s
    );
    SET @Status = @@ROWCOUNT;

    UPDATE dbo.MaestroDocumentos
    SET ChileExpress = 0
    WHERE ChileExpress IS NULL OR ChileExpress <> 0;

    COMMIT TRANSACTION;
END
GO
