-- 042: crea spTraeDatosAlzamiento_v2 (columnas con nombre único) y da EXECUTE al rol de la API sobre los SP del "Formulario Alzamiento" (frmAlzamiento.asp). No modifica SP existentes.
--
-- spTraeDatosAlzamiento devuelve dos columnas llamadas FechaIngresoRNVM y, cuando el cliente no tiene
-- Alzamiento para la PPU, una primera columna sin nombre (-1) con los datos de su Transferencia. El _v2
-- hace lo mismo con nombres únicos y tipos iguales en las dos ramas:
--   FechaSolicitudRNVM (antes "FechaIngresoRNVM", la primera) y FechaIngresoRNVM, ambas dd/mm/aaaa;
--   DesdeTransferencia = 1 cuando los datos salen de la Transferencia (MaestroID = -1).
-- Con varias filas (el SP de guardar ya no busca la PPU, así que puede haber repetidos) ordena por
-- MaestroID para que la API tome siempre la misma.
--
-- SP usados sin cambios: spInsertAlzamiento (guardar), spListadoMonto (valores de cobro T, N y M).
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spTraeDatosAlzamiento_v2
  @ClienteID numeric(18, 0),
  @PPU varchar(8)
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  IF EXISTS (SELECT 1 FROM dbo.Maestro WHERE PPU = @PPU AND TipoSolicitudID = 'A' AND ClienteID = @ClienteID)
  BEGIN
    SELECT
      CAST(0 AS bit) AS DesdeTransferencia,
      m.MaestroID,
      m.PPU,
      m.NroOperacion,
      m.Material,
      m.NroSolicitudRNVM,
      CONVERT(varchar(10), m.FechaSolicitudRNVM, 103) AS FechaSolicitudRNVM,
      m.Oficina,
      m.EstadoRNVMID,
      m.ObservacionID,
      m.Comentario,
      m.URLPDF,
      m.EntregaAlzamiento,
      m.TieneInscripcionOriginal,
      m.AnotacionMeraTenencia,
      m.AnotacionProhibiciones,
      m.DeclaracionJurada,
      m.MandatoCiaSeguro,
      m.CopiaContratoLeasing,
      CONVERT(varchar(10), m.FechaRecepcionBanco, 103) AS FechaRecepcionBanco,
      CONVERT(varchar(10), m.FechaIngresoRNVM, 103) AS FechaIngresoRNVM,
      m.ObservacionesLimbo,
      m.Folio,
      m.EscrituraAlzamiento,
      m.Factura,
      m.ActaEntreagaVoluntaria,
      m.OrdenJudicial,
      m.ValorNotaria,
      m.ValorTramita,
      m.ValorAlzamiento,
      m.PPUDV,
      m.OficinaSolicitudMT,
      m.NroSolicitudMT,
      CONVERT(varchar(10), m.FechaSolicitudMT, 103) AS FechaSolicitudMT,
      (SELECT TOP 1 e.Estado
         FROM dbo.Maestro t
         JOIN dbo.Estado e ON e.EstadoID = t.EstadoRNVMID
        WHERE t.TipoSolicitudID = 'T' AND t.PPU = @PPU) AS EstadoTransferencia,
      m.chkRut,
      m.chkEC,
      m.AnoFiltro
    FROM dbo.Maestro m
    WHERE m.PPU = @PPU
      AND m.TipoSolicitudID = 'A'
      AND m.ClienteID = @ClienteID
    ORDER BY m.MaestroID;
  END
  ELSE
  BEGIN
    SELECT
      CAST(1 AS bit) AS DesdeTransferencia,
      CAST(-1 AS numeric(18, 0)) AS MaestroID,
      m.PPU,
      m.NroOperacion,
      m.Material,
      m.NroSolicitudRNVM,
      CONVERT(varchar(10), m.FechaSolicitudRNVM, 103) AS FechaSolicitudRNVM,
      m.Oficina,
      CAST(NULL AS numeric(18, 0)) AS EstadoRNVMID,
      m.ObservacionID,
      CAST(NULL AS varchar(1024)) AS Comentario,
      CAST(NULL AS varchar(255)) AS URLPDF,
      m.EntregaAlzamiento,
      m.TieneInscripcionOriginal,
      m.AnotacionMeraTenencia,
      m.AnotacionProhibiciones,
      m.DeclaracionJurada,
      m.MandatoCiaSeguro,
      m.CopiaContratoLeasing,
      CAST(NULL AS varchar(10)) AS FechaRecepcionBanco,
      CAST(NULL AS varchar(10)) AS FechaIngresoRNVM,
      CAST(NULL AS varchar(200)) AS ObservacionesLimbo,
      m.Folio,
      m.EscrituraAlzamiento,
      m.Factura,
      m.ActaEntreagaVoluntaria,
      m.OrdenJudicial,
      m.ValorNotaria,
      m.ValorTramita,
      m.ValorAlzamiento,
      m.PPUDV,
      m.OficinaSolicitudMT,
      m.NroSolicitudMT,
      CONVERT(varchar(10), m.FechaSolicitudMT, 103) AS FechaSolicitudMT,
      e.Estado AS EstadoTransferencia,
      m.chkRut,
      m.chkEC,
      m.AnoFiltro
    FROM dbo.Maestro m
    LEFT JOIN dbo.Estado e ON e.EstadoID = m.EstadoRNVMID
    WHERE m.PPU = @PPU
      AND m.TipoSolicitudID = 'T'
      AND m.ClienteID = @ClienteID
    ORDER BY m.MaestroID;
  END
END
GO

GRANT EXECUTE ON OBJECT::dbo.spTraeDatosAlzamiento_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertAlzamiento TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListadoMonto TO rol_api_tramita;
GO
