-- 048: crea spDatosCertificado_v2 (los datos de los certificados Leasing, Copec y TAG, con nombre en cada columna) y da EXECUTE al rol de la API sobre spGetCorrelativo. No modifica SP existentes.
--
-- CertificadoLeasing.asp, CertificadoLeasingCopec.asp y CertificadoTAG.asp leen spDatosPrimeraInscripcionCertificados
-- por posición; el vencimiento del contrato (VctoCtoL) sale en una columna sin nombre. El _v2 devuelve solo
-- lo que usan los certificados, con el mismo filtro activo del original (cliente y MaestroID, de cualquier
-- producto: Primera Inscripción o Transferencia) y el vencimiento como dd/mm/aaaa.
--
-- spGetCorrelativo se usa sin cambios: el ASP lo llama al abrir cada certificado y suma 1 al correlativo
-- 'P' del cliente y del año (decisión del usuario, 2026-12-18: se mantiene).
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spDatosCertificado_v2
  @ClienteID numeric(18, 0),
  @MaestroID numeric(18, 0)
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  SELECT
    m.MaestroID,
    m.PPU,
    m.PPUDV,
    m.NroOperacion,
    m.NroFactura,
    m.AnoFabricacion,
    m.Color,
    TipoVehiculo = tv.TipoVehiculo,
    Marca = ma.Marca,
    Modelo = mo.Modelo,
    VencimientoContrato = CONVERT(varchar(10), m.VctoCtoL, 103),
    m.RutCliente,
    m.RazonSocialCliente,
    m.DomicilioCliente,
    m.NumDomicilioCliente,
    m.ComplementoCliente,
    m.ComunaCliente
  FROM dbo.Maestro m
  LEFT JOIN dbo.Modelos mo ON mo.ModeloID = m.ModeloID
  LEFT JOIN dbo.Marcas ma ON ma.MarcaID = m.MarcaID
  LEFT JOIN dbo.TipoVehiculo tv ON tv.TipoVehiculoID = m.TipoVehiculoID
  WHERE m.ClienteID = @ClienteID
    AND m.MaestroID = @MaestroID;
END
GO

GRANT EXECUTE ON OBJECT::dbo.spDatosCertificado_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGetCorrelativo TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGetDatosCliente TO rol_api_tramita;
GO
