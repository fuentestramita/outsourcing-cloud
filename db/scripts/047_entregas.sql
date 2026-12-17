-- 047: crea los SP _v2 de las pantallas de ENTREGAS (vwListadoEntrega.asp, vwListadoEntregaTR.asp, vwListadoEntregaTRBco.asp y vwListadoEntregaRI.asp, con desmarcaTieneListado.asp) y da EXECUTE al rol de la API. No toca los SP originales (los usa el ASP).
--
-- Por qué:
--   * spDesmarcaListadoPI, spDesmarcaListadoTR y spDesmarcaListadoR arman el UPDATE concatenando la
--     lista de IDs y las observaciones y lo ejecutan con exec(): permiten inyectar SQL y no filtran
--     por cliente. Además spDesmarcaListadoR deja una comilla sin cerrar y siempre falla.
--   * spGetListadoEntregaRI lee TieneListadoRI, pero el formulario de Reingreso (spInsertReingreso)
--     enciende TieneListadoR: en el ASP lo digitado nunca aparece. Decisión del usuario (2026-12-17):
--     listar y marcar con TieneListadoR.
--   * Los cuatro listados tienen columnas distintas; el _v2 devuelve todas con nombre en una consulta.
--
-- @Producto: 'P' Primera Inscripción, 'T' Transferencia, 'B' Transferencia Banco, 'R' Reingreso.
-- Marca de pendiente: P → TieneListadoPI; T y B → TieneListadoTR; R → TieneListadoR.
-- Correlativo: el mismo cálculo que spGetUltimoCorrelativo, con el tipo que usa cada página del ASP
-- (P → 'P', T y B → 'T', R → 'R'; Transferencia Banco comparte el de Transferencia, decisión del usuario).
--
-- Los SP:
--   1. spListadoEntrega_v2(@ClienteID, @Producto, @Correlativo, @Ano): sin @Correlativo, los
--      pendientes del cliente (como spGetListadoEntrega*); con él, los entregados con ese correlativo
--      y año, para imprimir la hoja de una entrega ya hecha. Solo lectura. Orden por PPU.
--   2. spMarcaEntrega_v2(@ClienteID, @Producto, @MaestroIDs, @Correlativo, @Observaciones,
--      @Status OUTPUT): en una transacción hace lo de spDesmarcaListado* (FechaEntrega = ahora, marca
--      en 0, CorrelativoEntrega, AnoCorrelativo = año actual y ObservacionEntrega) solo si todos los
--      IDs son pendientes del cliente y del producto, y si el correlativo es mayor que el último del
--      año (el ASP solo lo revisaba en el navegador). @Status: 0 marcado; 1 correlativo no mayor que
--      el último; 2 algún ID no está pendiente para el cliente (no marca ninguno).
-- @MaestroIDs: IDs separados por coma ("15,16,20"); STRING_SPLIT (la BD está en nivel 150).
-- Observaciones vacías se guardan como NULL (el ASP guardaba ''); la columna admite 800 caracteres.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spListadoEntrega_v2
    @ClienteID   numeric(18, 0),
    @Producto    char(1),
    @Correlativo int = NULL,
    @Ano         int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

    DECLARE @Tipo char(1) = @Producto;

    SELECT
        m.MaestroID,
        m.PPU,
        m.NroPlacas,
        m.NroOperacion,
        m.NroFactura,
        m.NroSolicitudRNVM AS NroSolicitud,
        CONVERT(varchar(10), m.FechaRecepcionBanco, 103) AS FechaRecepcion,
        ob.Observacion,
        m.TieneTAG,
        m.SolicitudBanco,
        m.ValorInscripcion,
        m.ValorTramita,
        m.ValorNotaria,
        m.ValorTransferencia,
        m.ValorCAV,
        m.ValorAlzamientoTransferencia,
        m.ValorDespachoCorreo,
        m.ValorTAG,
        CONVERT(varchar(10), m.FechaEntrega, 103) AS FechaEntrega,
        m.ObservacionEntrega
    FROM dbo.Maestro m
    LEFT JOIN dbo.Observaciones ob ON ob.ObservacionId = m.ObservacionId
    WHERE m.ClienteID = @ClienteID
      AND m.TipoSolicitudID = @Tipo
      AND (
          (@Correlativo IS NULL AND (
              (@Producto = 'P' AND m.TieneListadoPI = 1)
              OR (@Producto IN ('T', 'B') AND m.TieneListadoTR = 1)
              OR (@Producto = 'R' AND m.TieneListadoR = 1)))
          OR (@Correlativo IS NOT NULL
              AND m.CorrelativoEntrega = @Correlativo
              AND m.AnoCorrelativo = @Ano)
      )
    ORDER BY m.PPU, m.MaestroID;
END
GO

CREATE OR ALTER PROCEDURE dbo.spMarcaEntrega_v2
    @ClienteID     numeric(18, 0),
    @Producto      char(1),
    @MaestroIDs    varchar(max),
    @Correlativo   int,
    @Observaciones varchar(800),
    @Status        int OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @Ano int = YEAR(GETDATE());
    DECLARE @TipoCorrelativo char(1) = CASE WHEN @Producto = 'B' THEN 'T' ELSE @Producto END;
    DECLARE @Ultimo int;
    DECLARE @Pedidos int;
    DECLARE @Encontrados int;
    DECLARE @Ids TABLE (MaestroID numeric(18, 0) PRIMARY KEY);

    BEGIN TRANSACTION;

    -- Same query as spGetUltimoCorrelativo, locked so two users cannot take the same number.
    SELECT @Ultimo = ISNULL(MAX(CorrelativoEntrega), 0)
    FROM dbo.Maestro WITH (UPDLOCK, HOLDLOCK)
    WHERE TipoSolicitudID = @TipoCorrelativo
      AND ClienteID = @ClienteID
      AND YEAR(FechaEntrega) = @Ano
      AND AnoCorrelativo = @Ano;

    IF @Correlativo IS NULL OR @Correlativo <= @Ultimo
    BEGIN
        SET @Status = 1;
        ROLLBACK TRANSACTION;
        RETURN;
    END

    SELECT @Pedidos = COUNT(DISTINCT TRY_CONVERT(numeric(18, 0), LTRIM(RTRIM(s.value))))
    FROM STRING_SPLIT(@MaestroIDs, ',') s;

    INSERT INTO @Ids (MaestroID)
    SELECT m.MaestroID
    FROM dbo.Maestro m WITH (UPDLOCK)
    WHERE m.ClienteID = @ClienteID
      AND m.TipoSolicitudID = @Producto
      AND ((@Producto = 'P' AND m.TieneListadoPI = 1)
        OR (@Producto IN ('T', 'B') AND m.TieneListadoTR = 1)
        OR (@Producto = 'R' AND m.TieneListadoR = 1))
      AND m.MaestroID IN (
          SELECT TRY_CONVERT(numeric(18, 0), LTRIM(RTRIM(s.value)))
          FROM STRING_SPLIT(@MaestroIDs, ',') s
      );
    SET @Encontrados = @@ROWCOUNT;

    IF @Pedidos = 0 OR @Encontrados <> @Pedidos
    BEGIN
        SET @Status = 2;
        ROLLBACK TRANSACTION;
        RETURN;
    END

    UPDATE m
    SET m.FechaEntrega = GETDATE(),
        m.TieneListadoPI = CASE WHEN @Producto = 'P' THEN 0 ELSE m.TieneListadoPI END,
        m.TieneListadoTR = CASE WHEN @Producto IN ('T', 'B') THEN 0 ELSE m.TieneListadoTR END,
        m.TieneListadoR = CASE WHEN @Producto = 'R' THEN 0 ELSE m.TieneListadoR END,
        m.CorrelativoEntrega = @Correlativo,
        m.AnoCorrelativo = @Ano,
        m.ObservacionEntrega = NULLIF(@Observaciones, '')
    FROM dbo.Maestro m
    JOIN @Ids i ON i.MaestroID = m.MaestroID;

    COMMIT TRANSACTION;
    SET @Status = 0;
END
GO

GRANT EXECUTE ON OBJECT::dbo.spListadoEntrega_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spMarcaEntrega_v2 TO rol_api_tramita;
-- spGetUltimoCorrelativo_v2 ya tiene EXECUTE (039).
GO
