-- 039: crea los SP _v2 de "Genera Archivo TXT" (lstArchivoEnviar.asp y ArchivoRegistro.asp) y da EXECUTE al rol de la API. No toca los SP originales (los usa el ASP).
--
-- Por qué:
--   * spListadoRegistroEnviar y spGetUltimoCorrelativo devuelven columnas sin nombre (la fecha del
--     documento y el correlativo); el driver de la API no las puede leer por nombre (CLAUDE.md §5.6).
--   * spListadoRegistroPreview, spListadoRegistro, spMarcaEnviar y spMarcaEnviados arman la sentencia
--     concatenando la lista de IDs y la ejecutan con exec(): permiten inyectar SQL. Además, las dos
--     marcas no filtran por cliente.
-- Los SP:
--   1. spListadoRegistroEnviar_v2(@ClienteID): igual que el original (Mera Tenencia del cliente,
--      estado RNVM distinto de 4, "Enviar a Registro" marcado, orden por PPU) con columnas con nombre.
--   2. spGetUltimoCorrelativo_v2(@TipoDocumentoID, @ClienteID): igual que el original, con nombre.
--   3. spListadoRegistro_v2(@ClienteID, @MaestroIDs): filas del archivo para la vista previa, sin
--      marcar nada (lo mismo que spListadoRegistroPreview y spListadoRegistro, que son iguales).
--   4. spGeneraArchivoRegistro_v2(@ClienteID, @MaestroIDs, @Correlativo, @Status OUTPUT): en una
--      transacción hace lo de spMarcaEnviar + spMarcaEnviados (FechaEntrega = hoy, EstadoRNVMID = 2,
--      CorrelativoEntrega, EnviadoRegistro = 1, EnviarRegistro = 0, ParaEnvio = 0 y AnoCorrelativo =
--      año actual) solo en los trámites del cliente que el archivo incluye, y devuelve sus filas.
--      Comprueba en el servidor que el correlativo sea mayor que el último del año (el ASP solo lo
--      revisaba en el navegador). @Status: 0 generado; 1 correlativo no mayor que el último;
--      2 ningún trámite de la lista es del cliente.
--   5. spListadoRegistroCorrelativo_v2(@ClienteID, @Correlativo, @Ano): filas de un envío ya hecho,
--      para volver a descargar el archivo sin marcar nada (decisión del usuario, 2026-12-16; el ASP
--      dejaba el archivo en la carpeta Registro del servidor). Solo lectura.
-- @MaestroIDs: IDs separados por coma ("15,16,20"). STRING_SPLIT requiere nivel de compatibilidad 130
-- o más; la BD está en 150.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spListadoRegistroEnviar_v2
    @ClienteID numeric(18, 0)
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

    SELECT
        m.MaestroID,
        m.PPU,
        m.RutPropietarioActual,
        m.TituloMeraTenenciaID,
        m.CalidadMeraTenenciaID,
        m.RutMeroTenedor,
        m.RutSolicitante,
        m.TelefonoSolicitante,
        m.TipoDocumentoID,
        m.NaturalezaDocumentoID,
        m.NroDocumento,
        CONVERT(varchar(8), m.FechaDocumento, 112) AS FechaDocumento,
        c.Ciudad AS LugarDocumento,
        n.Notario AS AutorizanteDocumento,
        m.Tribunal,
        m.AnoCausa,
        m.EnviadoRegistro
    FROM dbo.Maestro m
    LEFT JOIN dbo.Notarios n ON n.NotarioID = m.AutorizanteDocumentoID
    LEFT JOIN dbo.Ciudades c ON c.CiudadID = m.LugarDocumentoID
    WHERE m.TipoSolicitudID = 'M'
      AND m.ClienteID = @ClienteID
      AND m.EstadoRNVMID <> 4
      AND m.EnviarRegistro = 1
    ORDER BY m.PPU, m.MaestroID;
END
GO

CREATE OR ALTER PROCEDURE dbo.spGetUltimoCorrelativo_v2
    @TipoDocumentoID varchar(1),
    @ClienteID       numeric(18, 0)
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

    SELECT ISNULL(MAX(CorrelativoEntrega), 0) AS UltimoCorrelativo
    FROM dbo.Maestro
    WHERE TipoSolicitudID = @TipoDocumentoID
      AND ClienteID = @ClienteID
      AND YEAR(FechaEntrega) = YEAR(GETDATE())
      AND AnoCorrelativo = YEAR(GETDATE());
END
GO

CREATE OR ALTER PROCEDURE dbo.spListadoRegistro_v2
    @ClienteID  numeric(18, 0),
    @MaestroIDs varchar(max)
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

    SELECT
        m.MaestroID,
        m.PPU,
        m.RutPropietarioActual,
        m.TituloMeraTenenciaID,
        m.CalidadMeraTenenciaID,
        m.RutMeroTenedor,
        m.RutSolicitante,
        m.TelefonoSolicitante,
        m.TipoDocumentoID,
        m.NaturalezaDocumentoID,
        m.NroDocumento,
        CONVERT(varchar(8), m.FechaDocumento, 112) AS FechaDocumento,
        c.Ciudad AS LugarDocumento,
        n.Notario AS AutorizanteDocumento,
        m.Tribunal,
        m.AnoCausa
    FROM dbo.Maestro m
    LEFT JOIN dbo.Notarios n ON n.NotarioID = m.AutorizanteDocumentoID
    LEFT JOIN dbo.Ciudades c ON c.CiudadID = m.LugarDocumentoID
    WHERE m.TipoSolicitudID = 'M'
      AND m.ClienteID = @ClienteID
      AND m.EstadoRNVMID <> 4
      AND m.MaestroID IN (
          SELECT TRY_CONVERT(numeric(18, 0), LTRIM(RTRIM(s.value)))
          FROM STRING_SPLIT(@MaestroIDs, ',') s
      )
    ORDER BY m.PPU, m.MaestroID;
END
GO

CREATE OR ALTER PROCEDURE dbo.spGeneraArchivoRegistro_v2
    @ClienteID   numeric(18, 0),
    @MaestroIDs  varchar(max),
    @Correlativo int,
    @Status      int OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @Ano int = YEAR(GETDATE());
    DECLARE @Ultimo int;
    DECLARE @Ids TABLE (MaestroID numeric(18, 0) PRIMARY KEY);

    BEGIN TRANSACTION;

    -- Same query as spGetUltimoCorrelativo('M'), locked so two users cannot take the same number.
    SELECT @Ultimo = ISNULL(MAX(CorrelativoEntrega), 0)
    FROM dbo.Maestro WITH (UPDLOCK, HOLDLOCK)
    WHERE TipoSolicitudID = 'M'
      AND ClienteID = @ClienteID
      AND YEAR(FechaEntrega) = @Ano
      AND AnoCorrelativo = @Ano;

    IF @Correlativo IS NULL OR @Correlativo <= @Ultimo
    BEGIN
        SET @Status = 1;
        ROLLBACK TRANSACTION;
        RETURN;
    END

    -- The same rows the ASP writes to the file (spListadoRegistro).
    INSERT INTO @Ids (MaestroID)
    SELECT m.MaestroID
    FROM dbo.Maestro m
    WHERE m.TipoSolicitudID = 'M'
      AND m.ClienteID = @ClienteID
      AND m.EstadoRNVMID <> 4
      AND m.MaestroID IN (
          SELECT TRY_CONVERT(numeric(18, 0), LTRIM(RTRIM(s.value)))
          FROM STRING_SPLIT(@MaestroIDs, ',') s
      );

    IF NOT EXISTS (SELECT 1 FROM @Ids)
    BEGIN
        SET @Status = 2;
        ROLLBACK TRANSACTION;
        RETURN;
    END

    -- spMarcaEnviar followed by spMarcaEnviados (ParaEnvio ends at 0, as in the ASP).
    UPDATE m
    SET m.FechaEntrega = GETDATE(),
        m.EstadoRNVMID = 2,
        m.CorrelativoEntrega = @Correlativo,
        m.EnviadoRegistro = 1,
        m.EnviarRegistro = 0,
        m.ParaEnvio = 0,
        m.AnoCorrelativo = @Ano
    FROM dbo.Maestro m
    JOIN @Ids i ON i.MaestroID = m.MaestroID;

    COMMIT TRANSACTION;
    SET @Status = 0;

    SELECT
        m.MaestroID,
        m.PPU,
        m.RutPropietarioActual,
        m.TituloMeraTenenciaID,
        m.CalidadMeraTenenciaID,
        m.RutMeroTenedor,
        m.RutSolicitante,
        m.TelefonoSolicitante,
        m.TipoDocumentoID,
        m.NaturalezaDocumentoID,
        m.NroDocumento,
        CONVERT(varchar(8), m.FechaDocumento, 112) AS FechaDocumento,
        c.Ciudad AS LugarDocumento,
        n.Notario AS AutorizanteDocumento,
        m.Tribunal,
        m.AnoCausa
    FROM dbo.Maestro m
    JOIN @Ids i ON i.MaestroID = m.MaestroID
    LEFT JOIN dbo.Notarios n ON n.NotarioID = m.AutorizanteDocumentoID
    LEFT JOIN dbo.Ciudades c ON c.CiudadID = m.LugarDocumentoID
    ORDER BY m.PPU, m.MaestroID;
END
GO

CREATE OR ALTER PROCEDURE dbo.spListadoRegistroCorrelativo_v2
    @ClienteID   numeric(18, 0),
    @Correlativo int,
    @Ano         int
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

    SELECT
        m.MaestroID,
        m.PPU,
        m.RutPropietarioActual,
        m.TituloMeraTenenciaID,
        m.CalidadMeraTenenciaID,
        m.RutMeroTenedor,
        m.RutSolicitante,
        m.TelefonoSolicitante,
        m.TipoDocumentoID,
        m.NaturalezaDocumentoID,
        m.NroDocumento,
        CONVERT(varchar(8), m.FechaDocumento, 112) AS FechaDocumento,
        c.Ciudad AS LugarDocumento,
        n.Notario AS AutorizanteDocumento,
        m.Tribunal,
        m.AnoCausa,
        CONVERT(varchar(8), m.FechaEntrega, 112) AS FechaEntrega
    FROM dbo.Maestro m
    LEFT JOIN dbo.Notarios n ON n.NotarioID = m.AutorizanteDocumentoID
    LEFT JOIN dbo.Ciudades c ON c.CiudadID = m.LugarDocumentoID
    WHERE m.TipoSolicitudID = 'M'
      AND m.ClienteID = @ClienteID
      AND m.EnviadoRegistro = 1
      AND m.CorrelativoEntrega = @Correlativo
      AND m.AnoCorrelativo = @Ano
    ORDER BY m.PPU, m.MaestroID;
END
GO

GRANT EXECUTE ON OBJECT::dbo.spListadoRegistroEnviar_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGetUltimoCorrelativo_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListadoRegistro_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGeneraArchivoRegistro_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListadoRegistroCorrelativo_v2 TO rol_api_tramita;
GO
