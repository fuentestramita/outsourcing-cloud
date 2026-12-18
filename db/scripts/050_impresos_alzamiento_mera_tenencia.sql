-- 050: crea spDatosImpresoAlzamiento_v2 y spDatosImpresoMeraTenencia_v2 (datos de printAlzamiento.asp y printSolicitudMeraTenencia.asp, filtrados por cliente y con nombre en cada columna). No modifica SP existentes.
--
-- printAlzamiento.asp (botón "Imprimir Solicitud" del Formulario Alzamiento) lee spTraeDatosAlzamiento por
-- posición y el vehículo con spTraeDatosVehiculo(PPU), que busca la Transferencia de la PPU sin filtrar por
-- cliente. printSolicitudMeraTenencia.asp (Mera Tenencia y Reingreso Mera Tenencia) lee
-- spGetDatosMeraTenenciaImprimir, que filtra solo por MaestroID. Los _v2 devuelven lo mismo, con el cliente
-- en el filtro.
SET NOCOUNT ON;
GO

-- Alzamiento ('A') del cliente; vehículo de la Transferencia ('T') de la misma PPU y cliente.
CREATE OR ALTER PROCEDURE dbo.spDatosImpresoAlzamiento_v2
  @ClienteID numeric(18, 0),
  @MaestroID numeric(18, 0)
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  SELECT
    a.MaestroID,
    a.PPU,
    a.Comentario,
    a.OficinaSolicitudMT,
    a.NroSolicitudMT,
    FechaSolicitudMT = CONVERT(varchar(10), a.FechaSolicitudMT, 103),
    TipoVehiculo = UPPER(tv.TipoVehiculo),
    Marca = UPPER(ma.Marca),
    Modelo = UPPER(mo.Modelo),
    Color = UPPER(t.Color),
    t.AnoFabricacion,
    NroMotor = UPPER(t.NroMotor),
    NroChasis = UPPER(t.NroChasis),
    NroVin = UPPER(t.NroSerieVin)
  FROM dbo.Maestro AS a
    OUTER APPLY (
      SELECT TOP 1 m.*
      FROM dbo.Maestro AS m
      WHERE m.PPU = a.PPU AND m.TipoSolicitudID = 'T' AND m.ClienteID = a.ClienteID
      ORDER BY m.MaestroID DESC
    ) AS t
    LEFT JOIN dbo.TipoVehiculo AS tv ON tv.TipoVehiculoID = t.TipoVehiculoID
    LEFT JOIN dbo.Marcas AS ma ON ma.MarcaID = t.MarcaID
    LEFT JOIN dbo.Modelos AS mo ON mo.ModeloID = t.ModeloID
  WHERE a.ClienteID = @ClienteID
    AND a.MaestroID = @MaestroID
    AND a.TipoSolicitudID = 'A';
END
GO

-- Mera Tenencia o Reingreso Mera Tenencia del cliente: mismas columnas y joins que el original.
CREATE OR ALTER PROCEDURE dbo.spDatosImpresoMeraTenencia_v2
  @ClienteID numeric(18, 0),
  @MaestroID numeric(18, 0)
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  SELECT
    m.MaestroID,
    m.Oficina,
    m.NroOperacion,
    m.PPU,
    m.NroMotor,
    m.NroChasis,
    m.NombreRazonSocialPropietarioActual,
    m.RutPropietarioActual,
    tm.TituloMeraTenencia,
    cm.CalidadMeroTenedor,
    m.NombreRazonSocialMeroTenedor,
    m.RutMeroTenedor,
    td.TipoDocumento,
    nd.NaturalezaDoc,
    m.NroDocumento,
    FechaDocumento = CONVERT(varchar(10), m.FechaDocumento, 103),
    LugarDocumento = c.Ciudad,
    n.Notario,
    m.Observaciones
  FROM dbo.Maestro AS m
    LEFT JOIN dbo.TituloMeraTenencia AS tm ON tm.TituloMeraTenenciaID = m.TituloMeraTenenciaID
    LEFT JOIN dbo.CalidadMeroTenedor AS cm ON cm.CalidadMeroTenedorID = m.CalidadMeraTenenciaID
    LEFT JOIN dbo.TipoDocumento AS td ON td.TipoDocumentoID = m.TipoDocumentoID
    LEFT JOIN dbo.NaturalezaDoc AS nd ON nd.NaturalezaDocID = m.NaturalezaDocumentoID
    LEFT JOIN dbo.Notarios AS n ON n.NotarioID = m.AutorizanteDocumentoID
    LEFT JOIN dbo.Ciudades AS c ON c.CiudadID = m.LugarDocumentoID
  WHERE m.ClienteID = @ClienteID
    AND m.MaestroID = @MaestroID;
END
GO

GRANT EXECUTE ON OBJECT::dbo.spDatosImpresoAlzamiento_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spDatosImpresoMeraTenencia_v2 TO rol_api_tramita;
GO
