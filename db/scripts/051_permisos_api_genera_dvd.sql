-- 051: da EXECUTE al rol de la API sobre el SP de "Genera DVD" (lstGeneraDVD.asp). No crea ni modifica SP.
--
-- El SP se usa sin cambios: recibe todo por parámetro y no tiene SQL dinámico (el ASP armaba la
-- llamada concatenando texto; la API la hace con parámetros tipados).
--   spListaArchivosDVD   listado por producto, mes, año, correlativos de entrega y número de operación
SET NOCOUNT ON;
GO

GRANT EXECUTE ON OBJECT::dbo.spListaArchivosDVD TO rol_api_tramita;
GO
