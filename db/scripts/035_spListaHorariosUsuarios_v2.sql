-- 035: crea dbo.spListaHorariosUsuarios_v2 (Horarios de Acceso, horariosUsuarios.asp) y da EXECUTE al rol de la API sobre él y sobre spUpdateHorarios (sin cambios). No toca el SP original (lo usa el ASP).
--
-- Por qué: spListaHorariosUsuarios devuelve la hora de inicio y la de fin como columnas sin
-- nombre; el driver de la API las junta en una sola y no se pueden leer por nombre (CLAUDE.md §5.6).
-- Igual que el original: usuarios habilitados (Habilitado = 1), mismas columnas y horas en formato
-- hh:mi:ss (estilo 108).
-- Diferencias: las horas se llaman HoraInicio y HoraFin; orden por nombre (el original no tenía
-- ORDER BY y el orden quedaba al azar).
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spListaHorariosUsuarios_v2
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

    SELECT
        u.UserID,
        u.UserName,
        u.Nombre,
        CONVERT(varchar(8), u.HoraInicio, 108) AS HoraInicio,
        CONVERT(varchar(8), u.HoraFin, 108) AS HoraFin,
        u.DiasSemana
    FROM dbo.Users u
    WHERE u.Habilitado = 1
    ORDER BY u.Nombre, u.UserID;
END
GO

GRANT EXECUTE ON OBJECT::dbo.spListaHorariosUsuarios_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spUpdateHorarios TO rol_api_tramita;
GO
