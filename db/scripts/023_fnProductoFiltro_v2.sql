-- 023: crea dbo.fnProductoFiltro_v2: los registros de Maestro que muestra el listado de Productos (lstProductos.asp) con los filtros dados. La usan el listado (024) y "Asignar automáticamente" (026), así las dos operaciones trabajan sobre exactamente las mismas filas.
--
-- Por qué: en el ASP el listado (spListadoProductoNEW), el conteo para asignar
-- (spAsignaDatosPrimeraCUENTA) y la asignación (spAsignaDatosPrimera) repiten el filtro con
-- diferencias: la asignación no filtra por TAG, Solicita Despacho, RUT, EC, F88, N° documento ni
-- SLA, así que podía modificar registros que no estaban en el listado. No toca los SP originales.
-- Igual que el listado original (incluidas sus reglas poco intuitivas, para no cambiar lo que se ve):
--   * Solo registros con un estado RNVM existente (el original cruza con Estado obligatoriamente).
--   * Fechas: un registro sin la fecha cuenta como "ayer" (getdate()-1); carga banco sin fecha cuenta
--     como 01/01/1900. "Desde" es el día desde las 00:00:00 y "hasta" el día hasta las 23:59:59.
--   * Año de proceso: AnoFiltro, o el año de FechaRecepcionBanco, o el de FechaSolicitudRNVM; si se
--     filtra por correlativo de entrega, AnoCorrelativo.
--   * RUT: mero tenedor, adquirente o cliente. Casilla RUT: chkRut o chkCI.
--   * Estado y año aceptan listas separadas por coma ('-1' = todos), como el original.
--   * 'C' (Despacho Correo) no pasa por aquí: tiene su propio SP (025).
-- La API completa los "hasta" vacíos con el "desde", como hacía la página ASP.
SET NOCOUNT ON;
GO

CREATE OR ALTER FUNCTION dbo.fnProductoFiltro_v2
(
    @ClienteID         numeric(18, 0),
    @TipoSolicitudID   varchar(1),     -- '' = todos los productos
    @PPU               varchar(8),     -- '' = todas
    @NroOperacion      varchar(15),    -- '' = todas
    @DigitacionDesde   varchar(10),    -- dd/mm/aaaa, '' = sin filtro (FechaDigitado)
    @DigitacionHasta   varchar(10),
    @IngresoRnvmDesde  varchar(10),    -- FechaIngresoRNVM
    @IngresoRnvmHasta  varchar(10),
    @RecepcionDesde    varchar(10),    -- FechaRecepcionBanco
    @RecepcionHasta    varchar(10),
    @CargaBancoDesde   varchar(10),    -- FechaCargaBanco
    @CargaBancoHasta   varchar(10),
    @Estados           varchar(800),   -- EstadoRNVMID separados por coma, '-1' = todos
    @NroSolicitud      numeric(18, 0), -- 0 = todas
    @CorrelativoDesde  numeric(18, 0), -- 0 = sin filtro (CorrelativoEntrega)
    @CorrelativoHasta  numeric(18, 0),
    @Origen            varchar(50),    -- '' = todos
    @AnosProceso       varchar(800),   -- años separados por coma, '-1' = todos
    @Rut               varchar(13),    -- '' = todos
    @CorrelativoCarga  smallint,       -- -1 = todos
    @Tag               bit,
    @SolicitaDespacho  bit,
    @ChkRut            bit,
    @ChkEC             bit,
    @ChkF88            bit,
    @NroDocumento      numeric(18, 0), -- -1 = todos
    @SLA               varchar(10)     -- '' = todos
)
RETURNS TABLE
AS
RETURN
    SELECT m.MaestroID
    FROM dbo.Maestro m
    JOIN dbo.Estado e ON e.EstadoID = m.EstadoRNVMID
    WHERE m.ClienteID = @ClienteID
      AND (@TipoSolicitudID = '' OR m.TipoSolicitudID = @TipoSolicitudID)
      AND (@PPU = '' OR ISNULL(m.PPU, '') = @PPU)
      AND (@NroOperacion = '' OR m.NroOperacion = @NroOperacion)
      AND (@DigitacionDesde = ''
           OR ISNULL(m.FechaDigitado, GETDATE() - 1)
              BETWEEN CONVERT(datetime, @DigitacionDesde + ' 00:00:00', 103)
                  AND CASE WHEN @DigitacionHasta = '' THEN GETDATE()
                           ELSE CONVERT(datetime, @DigitacionHasta + ' 23:59:59', 103) END)
      AND (@IngresoRnvmDesde = ''
           OR ISNULL(m.FechaIngresoRNVM, GETDATE() - 1)
              BETWEEN CONVERT(datetime, @IngresoRnvmDesde + ' 00:00:00', 103)
                  AND CASE WHEN @IngresoRnvmHasta = '' THEN GETDATE()
                           ELSE CONVERT(datetime, @IngresoRnvmHasta + ' 23:59:59', 103) END)
      AND (@RecepcionDesde = ''
           OR ISNULL(m.FechaRecepcionBanco, GETDATE() - 1)
              BETWEEN CONVERT(datetime, @RecepcionDesde + ' 00:00:00', 103)
                  AND CASE WHEN @RecepcionHasta = '' THEN GETDATE()
                           ELSE CONVERT(datetime, @RecepcionHasta + ' 23:59:59', 103) END)
      AND (@CargaBancoDesde = ''
           OR ISNULL(m.FechaCargaBanco, CONVERT(datetime, '01/01/1900', 103))
              BETWEEN CONVERT(datetime, @CargaBancoDesde + ' 00:00:00', 103)
                  AND CASE WHEN @CargaBancoHasta = '' THEN GETDATE()
                           ELSE CONVERT(datetime, @CargaBancoHasta + ' 23:59:59', 103) END)
      AND (@Estados = '-1' OR m.EstadoRNVMID IN (SELECT Identificador FROM dbo.splitLista(@Estados)))
      AND (@NroSolicitud = 0 OR ISNULL(m.NroSolicitudRNVM, -1) = @NroSolicitud)
      AND (@CorrelativoDesde = 0
           OR ISNULL(m.CorrelativoEntrega, -1) BETWEEN @CorrelativoDesde AND @CorrelativoHasta)
      AND (@Origen = '' OR ISNULL(m.Origen, '') = @Origen)
      AND (@AnosProceso = '-1'
           OR (CASE WHEN @CorrelativoDesde = 0
                    THEN ISNULL(m.AnoFiltro, ISNULL(YEAR(m.FechaRecepcionBanco), YEAR(m.FechaSolicitudRNVM)))
                    ELSE m.AnoCorrelativo END)
              IN (SELECT Identificador FROM dbo.splitLista(@AnosProceso)))
      AND (@Rut = '' OR m.RutMeroTenedor = @Rut OR m.RutAdquirente = @Rut OR m.RutCliente = @Rut)
      AND (@CorrelativoCarga = -1 OR m.CorrelativoCarga = @CorrelativoCarga)
      AND (@Tag = 0 OR m.TieneTAG = 1)
      AND (@SolicitaDespacho = 0 OR m.SolicitaDespacho = 1)
      AND (@ChkRut = 0 OR m.chkRut = 1 OR m.chkCI = 1)
      AND (@ChkEC = 0 OR m.chkEC = 1)
      AND (@ChkF88 = 0 OR m.F88 = 1)
      AND (@NroDocumento = -1 OR m.NroDocumento = @NroDocumento)
      AND (@SLA = '' OR m.SLA = @SLA);
GO
