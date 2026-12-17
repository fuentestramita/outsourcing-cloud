-- 036: crea dbo.spListaContribuciones_v2 (Contribuciones, contribuciones.asp), paginado, y da EXECUTE al rol de la API sobre él y sobre spActualizaContribucion (sin cambios). No toca el SP original (lo usa el ASP).
--
-- Por qué: spListaContribuciones devuelve el año completo (unas 20 mil filas) y el rol y el subrol
-- como columnas sin nombre; el driver de la API las junta en una sola (CLAUDE.md §5.6). Además falla
-- ("Invalid length parameter") si un [rol-final] no tiene guion.
-- Igual que el original: filtro por año y tipo de carga (ISNULL(TipoCarga, '') = @TipoCarga: 'A'
-- anual, '' cuota), mismas columnas, rol = texto antes del guion y subrol = texto después.
-- Diferencias:
--   * Rol y SubRol con nombre; si no hay guion, Rol = [rol-final] completo y SubRol vacío.
--   * Paginado (@Pagina desde 1, @TamanoPagina) con Total.
--   * Orden por Comuna, [rol-final] e ID. El original seguía ordenando por los códigos digitados,
--     así que una fila cambiaba de lugar (y de página) al grabarla; ID desempata para que el orden sea
--     estable entre páginas.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spListaContribuciones_v2
    @Ano            int,
    @TipoCarga      varchar(1),
    @Pagina         int,
    @TamanoPagina   int
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

    SELECT
        CASE WHEN CHARINDEX('-', c.[rol-final]) > 0
             THEN SUBSTRING(c.[rol-final], 1, CHARINDEX('-', c.[rol-final]) - 1)
             ELSE c.[rol-final] END AS Rol,
        CASE WHEN CHARINDEX('-', c.[rol-final]) > 0
             THEN SUBSTRING(c.[rol-final], CHARINDEX('-', c.[rol-final]) + 1, LEN(c.[rol-final]))
             ELSE '' END AS SubRol,
        c.ComunaID,
        c.Comuna,
        c.Region,
        c.ID,
        c.Cuota,
        c.Cod91APagar,
        c.Cod304APAgar,
        c.Cod94APagar,
        c.sindatos,
        c.cod91,
        c.cod304Aseo,
        c.Cod02012,
        c.Cod02013,
        c.Cod92012,
        c.Cod92013,
        c.Revisado,
        c.ComunaTeso,
        c.Cod02014,
        c.Cod02011,
        c.Cod92014,
        c.Cod92011,
        c.Cod154APagar,
        c.Cod200APagar,
        c.Cod154,
        c.Cod200,
        c.Cod94,
        c.Observaciones,
        COUNT(*) OVER () AS Total
    FROM dbo.Contribuciones c
    WHERE c.Ano = @Ano
      AND ISNULL(c.TipoCarga, '') = @TipoCarga
    ORDER BY c.Comuna, c.[rol-final], c.ID
    OFFSET (@Pagina - 1) * @TamanoPagina ROWS
    FETCH NEXT @TamanoPagina ROWS ONLY;
END
GO

GRANT EXECUTE ON OBJECT::dbo.spListaContribuciones_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spActualizaContribucion TO rol_api_tramita;
GO
