-- 049: crea spDatosSolicitudImprimir_v2 y spDatosImpresoTransferencia_v2 (datos de los formularios impresos, filtrados por cliente y con nombre único en cada columna). No modifica SP existentes.
--
-- printSolicitud.asp lee spGetDatosSolicitudImprimir y printSolicitudTransfer.asp lee
-- spGetDatosSolicitudTransferImprimir; ambos filtran solo por MaestroID (cualquier cliente) y el primero
-- repite la columna UnidadCarga (la segunda es la unidad de peso). printTGR23.asp usa spTraeDatosTransferencia
-- y printAlzamientoTransferencia.asp usa spTraeDatosAlzamientoTransferencia (ramas incompatibles) más
-- spTraeDatosVehiculo (por PPU, sin cliente). Los _v2 devuelven lo mismo que usan esas páginas, con el
-- cliente en el filtro.
SET NOCOUNT ON;
GO

-- Solicitud de Primera Inscripción (printSolicitud.asp): mismas columnas y joins que el original.
CREATE OR ALTER PROCEDURE dbo.spDatosSolicitudImprimir_v2
  @ClienteID numeric(18, 0),
  @MaestroID numeric(18, 0)
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  SELECT
    M.MaestroID,
    M.PPU,
    TV.TipoVehiculo,
    MA.Marca,
    MO.Modelo,
    M.AnoFabricacion,
    M.Color,
    M.Carga,
    UnidadCarga = UC.UnidadCarga,
    M.NroMotor,
    M.NroChasis,
    NroSerieVIN = ISNULL(M.NroSerieVIN, M.NroVin),
    CO.Combustible,
    M.PesoBruto,
    UnidadPeso = UP.UnidadCarga,
    M.PotenciaMotor,
    UPot.UnidadPotencia,
    M.Traccion,
    CA.Carroceria,
    M.NroEjesDisponibles,
    M.RutAdquirente,
    M.NombreRazonSocialAdquirente,
    M.DireccionAdquirente,
    M.NumeroDireccionAdquirente,
    M.ComplementoDireccionAdquirente,
    M.ComunaAdquirente,
    M.CiudadAdquirente,
    TD.TipoDocumento,
    M.NaturalezaAdquisicion,
    M.NroDocumento,
    M.LugarDocumento,
    FechaDocumento = CONVERT(varchar(10), M.FechaDocumento, 103),
    M.EmisorDocumento,
    M.RutEmisorDocumento,
    M.Acreedor,
    M.PrecioVenta,
    FechaHoy = CONVERT(varchar(10), GETDATE(), 103)
  FROM dbo.Maestro AS M
    LEFT JOIN dbo.TipoVehiculo AS TV ON M.TipoVehiculoID = TV.TipoVehiculoID
    LEFT JOIN dbo.Marcas AS MA ON M.MarcaID = MA.MarcaID
    LEFT JOIN dbo.Modelos AS MO ON M.ModeloID = MO.ModeloID AND MA.MarcaID = MO.MarcaID
    LEFT JOIN dbo.UnidadCarga AS UC ON M.UnidadCargaID = UC.UnidadCargaID
    LEFT JOIN dbo.Carroceria AS CA ON M.CarroceriaID = CA.CarroceriaID
    LEFT JOIN dbo.Combustible AS CO ON M.CombustibleID = CO.CombustibleID
    LEFT JOIN dbo.TipoDocumento AS TD ON M.TipoDocumentoID = TD.TipoDocumentoID
    LEFT JOIN dbo.UnidadCarga AS UP ON M.UnidadPesoID = UP.UnidadCargaID
    LEFT JOIN dbo.UnidadPotencia AS UPot ON M.UnidadPotenciaID = UPot.UnidadPotenciaID
  WHERE M.ClienteID = @ClienteID
    AND M.MaestroID = @MaestroID;
END
GO

-- Solicitud de Transferencia, TGR23 y Solicitud de Alzamiento (printSolicitudTransfer.asp, printTGR23.asp y
-- printAlzamientoTransferencia.asp): el registro de Transferencia ('T') del cliente.
CREATE OR ALTER PROCEDURE dbo.spDatosImpresoTransferencia_v2
  @ClienteID numeric(18, 0),
  @MaestroID numeric(18, 0)
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  SELECT
    M.MaestroID,
    M.PPU,
    TV.TipoVehiculo,
    MA.Marca,
    MO.Modelo,
    M.AnoFabricacion,
    M.Color,
    M.NroMotor,
    M.NroChasis,
    M.NroSerieVin,
    TD.TipoDocumento,
    M.NroDocumento,
    M.LugarDocumento,
    FechaDocumento = CONVERT(varchar(10), M.FechaDocumento, 103),
    M.EmisorDocumento,
    M.RutEmisorDocumento,
    M.PrecioVenta,
    M.AvaluoFiscal,
    M.NotarioID,
    M.RutPropietarioActual,
    M.NombreRazonSocialPropietarioActual,
    M.DireccionPropietarioActual,
    M.NumeroDireccionPropietarioActual,
    M.ComplementoDireccionPropietarioActual,
    M.ComunaPropietarioActual,
    M.RutAdquirente,
    M.NombreRazonSocialAdquirente,
    M.DireccionAdquirente,
    M.NumeroDireccionAdquirente,
    M.ComplementoDireccionAdquirente,
    M.ComunaAdquirente,
    M.CiudadAdquirente,
    M.Comentario,
    M.OficinaSolicitudMT,
    M.NroSolicitudMT,
    FechaSolicitudMT = CONVERT(varchar(10), M.FechaSolicitudMT, 103),
    FechaHoy = CONVERT(varchar(10), GETDATE(), 103)
  FROM dbo.Maestro AS M
    LEFT JOIN dbo.TipoVehiculo AS TV ON M.TipoVehiculoID = TV.TipoVehiculoID
    LEFT JOIN dbo.Marcas AS MA ON M.MarcaID = MA.MarcaID
    LEFT JOIN dbo.Modelos AS MO ON M.ModeloID = MO.ModeloID AND MO.MarcaID = MA.MarcaID
    LEFT JOIN dbo.TipoDocumento AS TD ON M.TipoDocumentoID = TD.TipoDocumentoID
  WHERE M.ClienteID = @ClienteID
    AND M.MaestroID = @MaestroID
    AND M.TipoSolicitudID = 'T';
END
GO

GRANT EXECUTE ON OBJECT::dbo.spDatosSolicitudImprimir_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spDatosImpresoTransferencia_v2 TO rol_api_tramita;
GO
