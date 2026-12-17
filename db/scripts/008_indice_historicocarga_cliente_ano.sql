-- 008: crea el índice IX_HistoricoCarga_Cliente_Ano_Fecha (ClienteID, AnoCarga, FechaCarga) para que spListaHistoricoCarga_v2 (007) pagine sin recorrer la tabla. Repetible.
--
-- HistoricoCarga tiene ~18,8 millones de filas y ningún índice que empiece por ClienteID. Sin este
-- índice, una página del histórico de un año tarda 5 s o más, y en años con millones de filas
-- (cliente 2, 2022) no termina en 30 s. También beneficia al spListaHistoricoCarga original.
-- La creación lee toda la tabla: aplicarlo fuera del horario de uso. ONLINE = ON solo existe en las
-- ediciones Enterprise y Developer; en Standard o Express quitar esa opción.
SET NOCOUNT ON;

IF NOT EXISTS (SELECT 1
               FROM   sys.indexes
               WHERE  object_id = OBJECT_ID('dbo.HistoricoCarga')
                      AND name = 'IX_HistoricoCarga_Cliente_Ano_Fecha')
    CREATE NONCLUSTERED INDEX IX_HistoricoCarga_Cliente_Ano_Fecha
        ON dbo.HistoricoCarga(ClienteID, AnoCarga, FechaCarga DESC)
        INCLUDE(TipoSolicitudID, PPU, NroOperacion, NroFactura) WITH (SORT_IN_TEMPDB = ON);