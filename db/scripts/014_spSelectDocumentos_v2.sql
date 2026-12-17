-- 014: crea dbo.spSelectDocumentos_v2: listado de MaestroDocumentos (pantalla Documentos) paginado en SQL, con el total. No toca spSelectDocumentos ni spSelectTotalDocumento (los usa el ASP).
--
-- Por qué: el original copia la tabla completa (~355.000 filas) a una tabla temporal en cada página
-- (~2 s), su @Inicio es smallint (falla desde la fila 32.768) y el total lo calcula otro SP con
-- filtros distintos ('' frente a NULL).
-- Igual que el original:
--   * No filtra por cliente (decisión del usuario, 2026-12-15: se listan todos los documentos).
--   * Orden por MaestroDocumentoID descendente; mismos filtros de operación, RUT y entrega efectuada.
-- Diferencias:
--   * Fechas de recepción "desde" y "hasta" independientes (el original exigía las dos) y sin
--     convertir la columna, para poder usar índices.
--   * Total en una columna (NULL cuando @AntesDeID <> -1).
--   * @AntesDeID: la exportación a Excel lee bloques de IDs menores al último leído, sin OFFSET profundo.
--   * Observación con TRY_CONVERT: la columna es varchar y la de ObservacionesCorreo smallint.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spSelectDocumentos_v2
    @NroOperacion         varchar(15),     -- '' = todas
    @Rut                  varchar(13),     -- '' = todos (se guarda sin puntos y con guion)
    @SoloEntregados       bit,             -- 1 = solo EstadoEntrega = 1
    @FechaRecepcionInicio varchar(10),     -- dd/mm/aaaa, '' = sin límite
    @FechaRecepcionFin    varchar(10),     -- dd/mm/aaaa, '' = sin límite
    @AntesDeID            numeric(18, 0),  -- -1 = desde el más reciente
    @Pagina               int,
    @TamanoPagina         int
AS
BEGIN
    SET NOCOUNT ON;
    SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

    DECLARE @Desde datetime = CASE WHEN @FechaRecepcionInicio = '' THEN NULL
                                   ELSE CONVERT(datetime, @FechaRecepcionInicio, 103) END;
    DECLARE @Hasta datetime = CASE WHEN @FechaRecepcionFin = '' THEN NULL
                                   ELSE DATEADD(day, 1, CONVERT(datetime, @FechaRecepcionFin, 103)) END;
    DECLARE @Total int = NULL;

    IF @AntesDeID = -1
        SELECT @Total = COUNT(*)
        FROM dbo.MaestroDocumentos d
        WHERE (@NroOperacion = '' OR d.NroOperacion = @NroOperacion)
          AND (@Rut = '' OR d.RutCliente = @Rut)
          AND (@SoloEntregados = 0 OR d.EstadoEntrega = 1)
          AND (@Desde IS NULL OR d.FechaRecepcionBanco >= @Desde)
          AND (@Hasta IS NULL OR d.FechaRecepcionBanco < @Hasta)
        OPTION (RECOMPILE);

    SELECT d.MaestroDocumentoID,
           d.ClienteID,
           d.NroOperacion,
           CONVERT(varchar(10), d.FechaRecepcionBanco, 103) AS FechaRecepcionBanco,
           d.CodigoDespachoCorreo,
           d.RutCliente,
           d.EstadoEntrega,
           o.Observacion,
           d.ChileExpress,
           d.ClaveCorreo,
           d.RazonSocialCliente,
           d.DireccionCliente,
           d.NumeroDireccionCliente,
           d.ComplementoDireccionCliente,
           d.ComunaCliente,
           d.CiudadCliente,
           d.ContactoCliente,
           d.TelefonoContacto,
           d.EmailContacto,
           CONVERT(varchar(10), d.FechaEntregaChilexpress, 103) AS FechaEntregaChilexpress,
           @Total AS Total
    FROM dbo.MaestroDocumentos d
    LEFT JOIN dbo.ObservacionesCorreo o
           ON o.ObservacionCorreoID = TRY_CONVERT(smallint, d.ObservacionCorreoID)
    WHERE (@NroOperacion = '' OR d.NroOperacion = @NroOperacion)
      AND (@Rut = '' OR d.RutCliente = @Rut)
      AND (@SoloEntregados = 0 OR d.EstadoEntrega = 1)
      AND (@Desde IS NULL OR d.FechaRecepcionBanco >= @Desde)
      AND (@Hasta IS NULL OR d.FechaRecepcionBanco < @Hasta)
      AND (@AntesDeID = -1 OR d.MaestroDocumentoID < @AntesDeID)
    ORDER BY d.MaestroDocumentoID DESC
    OFFSET (@Pagina - 1) * @TamanoPagina ROWS FETCH NEXT @TamanoPagina ROWS ONLY
    OPTION (RECOMPILE);
END
GO
