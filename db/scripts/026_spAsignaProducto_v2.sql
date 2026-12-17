-- 026: crea dbo.spAsignaProducto_v2: "Asignar automáticamente a rangos seleccionados" de Productos (lstProductos.asp) sobre todos los registros del listado con los mismos filtros. Requiere 023. No toca spAsignaDatosPrimera ni spAsignaDatosPrimeraCUENTA (los usa el ASP).
--
-- Por qué: el original filtra distinto que el listado (sin TAG, Solicita Despacho, RUT, EC, F88,
-- N° documento ni SLA), así que podía modificar registros que no se veían; además asigna
-- SLA = @SLA siempre (dejar el SLA vacío lo borraba en todos los registros) y la página ASP le
-- enviaba '-1' cuando el código de correo y la oficina estaban vacíos, así que los grababa como '-1'.
-- Igual que el original:
--   * Fecha ingreso RNVM y fecha anotación = hoy (sin hora), si se marcan.
--   * Folio y oficina, si se marcan. Estado RNVM, si se elige uno (> 0). Correlativo de entrega, si es > 0.
--   * Reenviar Limbo y Enviar al registro quedan en 1 si se marcan (desmarcados no cambian nada).
--   * Año filtro: -2 = mantener; cualquier otro valor se graba (también -1, "Todos").
--   * Observaciones, Comentario y Origen se escriben solo en los registros donde están vacíos.
--   * @Status = cantidad de registros modificados.
-- Diferencias:
--   * Mismo filtro que el listado (fnProductoFiltro_v2), en una transacción.
--   * Código de correo y SLA solo se graban si se escriben. Oficina marcada y vacía queda NULL.
--   * Sin "Cargar PDF" (UrlPDFFolio): la subida de archivos se migra aparte.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spAsignaProducto_v2
    -- Filtros (los mismos de spListadoProducto_v2)
    @ClienteID              numeric(18, 0),
    @TipoSolicitudID        varchar(1),
    @PPU                    varchar(8),
    @NroOperacion           varchar(15),
    @DigitacionDesde        varchar(10),
    @DigitacionHasta        varchar(10),
    @IngresoRnvmDesde       varchar(10),
    @IngresoRnvmHasta       varchar(10),
    @RecepcionDesde         varchar(10),
    @RecepcionHasta         varchar(10),
    @CargaBancoDesde        varchar(10),
    @CargaBancoHasta        varchar(10),
    @Estados                varchar(800),
    @NroSolicitud           numeric(18, 0),
    @CorrelativoDesde       numeric(18, 0),
    @CorrelativoHasta       numeric(18, 0),
    @Origen                 varchar(50),
    @AnosProceso            varchar(800),
    @Rut                    varchar(13),
    @CorrelativoCarga       smallint,
    @Tag                    bit,
    @SolicitaDespacho       bit,
    @ChkRut                 bit,
    @ChkEC                  bit,
    @ChkF88                 bit,
    @NroDocumento           numeric(18, 0),
    @SLA                    varchar(10),
    -- Valores a asignar
    @AsignaFechaIngresoRNVM bit,
    @AsignaFechaAnotacion   bit,
    @AsignaFolio            bit,
    @Folio                  numeric(18, 0),  -- NULL = vacío
    @AsignaOficina          bit,
    @Oficina                varchar(50),     -- '' = vacío
    @EstadoAsignacion       numeric(18, 0),  -- <= 0 = no cambia
    @ReenviarLimbo          bit,
    @CorrelativoEntrega     int,             -- <= 0 = no cambia
    @ClaveCorreo            varchar(50),     -- '' = no cambia
    @AnoFiltro              int,             -- -2 = no cambia
    @AsignaOrigen           varchar(50),     -- solo donde Origen está vacío
    @Observaciones          varchar(500),    -- solo donde Observaciones / Comentario están vacíos
    @EnviarRegistro         bit,
    @AsignaSLA              varchar(10),     -- '' = no cambia
    @Status                 int OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @hoy datetime = CONVERT(datetime, CONVERT(varchar(10), GETDATE(), 103), 103);
    DECLARE @ids TABLE (MaestroID numeric(18, 0) PRIMARY KEY);

    BEGIN TRANSACTION;

    INSERT INTO @ids (MaestroID)
    SELECT MaestroID
    FROM dbo.fnProductoFiltro_v2(@ClienteID, @TipoSolicitudID, @PPU, @NroOperacion,
                                 @DigitacionDesde, @DigitacionHasta, @IngresoRnvmDesde,
                                 @IngresoRnvmHasta, @RecepcionDesde, @RecepcionHasta,
                                 @CargaBancoDesde, @CargaBancoHasta, @Estados, @NroSolicitud,
                                 @CorrelativoDesde, @CorrelativoHasta, @Origen, @AnosProceso,
                                 @Rut, @CorrelativoCarga, @Tag, @SolicitaDespacho, @ChkRut,
                                 @ChkEC, @ChkF88, @NroDocumento, @SLA)
    OPTION (RECOMPILE);

    UPDATE m SET
        FechaIngresoRNVM   = CASE WHEN @AsignaFechaIngresoRNVM = 1 THEN @hoy ELSE m.FechaIngresoRNVM END,
        FechaAnotacion     = CASE WHEN @AsignaFechaAnotacion = 1 THEN @hoy ELSE m.FechaAnotacion END,
        Folio              = CASE WHEN @AsignaFolio = 1 THEN @Folio ELSE m.Folio END,
        Oficina            = CASE WHEN @AsignaOficina = 1 THEN NULLIF(@Oficina, '') ELSE m.Oficina END,
        EstadoRNVMID       = CASE WHEN @EstadoAsignacion > 0 THEN @EstadoAsignacion ELSE m.EstadoRNVMID END,
        ReenviarLimbo      = CASE WHEN @ReenviarLimbo = 1 THEN 1 ELSE m.ReenviarLimbo END,
        CorrelativoEntrega = CASE WHEN @CorrelativoEntrega > 0 THEN @CorrelativoEntrega ELSE m.CorrelativoEntrega END,
        ClaveCorreo        = CASE WHEN @ClaveCorreo <> '' THEN @ClaveCorreo ELSE m.ClaveCorreo END,
        AnoFiltro          = CASE WHEN @AnoFiltro = -2 THEN m.AnoFiltro ELSE @AnoFiltro END,
        Observaciones      = CASE WHEN LTRIM(RTRIM(ISNULL(m.Observaciones, ''))) = '' THEN @Observaciones ELSE m.Observaciones END,
        Comentario         = CASE WHEN LTRIM(RTRIM(ISNULL(m.Comentario, ''))) = '' THEN @Observaciones ELSE m.Comentario END,
        Origen             = CASE WHEN LTRIM(RTRIM(ISNULL(m.Origen, ''))) = '' THEN @AsignaOrigen ELSE m.Origen END,
        EnviarRegistro     = CASE WHEN @EnviarRegistro = 1 THEN 1 ELSE m.EnviarRegistro END,
        SLA                = CASE WHEN @AsignaSLA <> '' THEN @AsignaSLA ELSE m.SLA END
    FROM dbo.Maestro m
    JOIN @ids i ON i.MaestroID = m.MaestroID;

    SET @Status = @@ROWCOUNT;

    COMMIT TRANSACTION;
END
GO
