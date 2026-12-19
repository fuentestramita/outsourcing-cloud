-- 055: crea spTraeUltimaDireccionCliente_v2, la última dirección de un RUT, igual que el original pero más rápida. No toca el original ni tablas o índices.
--
-- Por qué: el original lee completas Maestro, MaestroDocumentos y CargasDespachoCorreo (1,9 millones de
-- filas) porque compara RIGHT('0' + RUT, 10), que no puede usar índices. Mismas columnas y mismo criterio:
-- la de FechaCargaBanco más reciente que tenga dirección. Cambia solo la forma de buscar:
--   Maestro: primero los ID, con columnas que están en índices angostos, y después los datos de esas filas.
--   CargasDespachoCorreo: RutCliente igual al RUT con o sin el cero inicial, con el índice que ya tiene.
--     Un RUT de más de 10 caracteres en esa tabla no se encontraría (no hay: el más largo tiene 10).
-- Si varias empatan en la fecha, el original no definía cuál; aquí el orden es fijo.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spTraeUltimaDireccionCliente_v2
  @Rut varchar(15)
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

  DECLARE @Buscado varchar(10) = RIGHT('0' + @Rut, 10);
  -- NULL si no empieza con cero: entonces no hay una forma más corta del mismo RUT.
  DECLARE @SinCero varchar(10) = CASE WHEN LEFT(@Buscado, 1) = '0' THEN SUBSTRING(@Buscado, 2, 9) END;

  CREATE TABLE #Encontrados (MaestroID numeric(18, 0) NOT NULL);

  INSERT INTO #Encontrados (MaestroID)
  SELECT MaestroID FROM dbo.Maestro
  WHERE TipoSolicitudID = 'P' AND RIGHT('0' + RutCliente, 10) = @Buscado;

  INSERT INTO #Encontrados (MaestroID)
  SELECT MaestroID FROM dbo.Maestro
  WHERE TipoSolicitudID = 'T' AND RIGHT('0' + RutAdquirente, 10) = @Buscado;

  INSERT INTO #Encontrados (MaestroID)
  SELECT MaestroID FROM dbo.Maestro
  WHERE TipoSolicitudID IN ('M', 'A') AND RIGHT('0' + RutMeroTenedor, 10) = @Buscado;

  SELECT TOP (1) TipoSolicitudID, RUT, RAZONSOCIAL, DIRECCION, NUMERO, COMPLEMENTO, COMUNA, CIUDAD, FECHACARGABANCO
  FROM (
    SELECT m.TipoSolicitudID, m.RutCliente AS RUT, m.RazonSocialCliente AS RAZONSOCIAL, m.DomicilioCliente AS DIRECCION,
      ISNULL(m.NumDomicilioCliente, '') AS NUMERO, ISNULL(m.ComplementoCliente, '') AS COMPLEMENTO,
      m.ComunaCliente AS COMUNA, m.CiudadCliente AS CIUDAD, m.FechaCargaBanco AS FECHACARGABANCO
    FROM #Encontrados AS e
    JOIN dbo.Maestro AS m ON m.MaestroID = e.MaestroID
    WHERE m.TipoSolicitudID = 'P' AND m.DomicilioCliente IS NOT NULL
    UNION ALL
    SELECT m.TipoSolicitudID, m.RutAdquirente AS RUT, m.NombreRazonSocialAdquirente AS RAZONSOCIAL, m.DireccionAdquirente AS DIRECCION,
      ISNULL(m.NumeroDireccionAdquirente, '') AS NUMERO, ISNULL(m.ComplementoDireccionAdquirente, '') AS COMPLEMENTO,
      m.ComunaAdquirente AS COMUNA, m.CiudadAdquirente AS CIUDAD, m.FechaCargaBanco AS FECHACARGABANCO
    FROM #Encontrados AS e
    JOIN dbo.Maestro AS m ON m.MaestroID = e.MaestroID
    WHERE m.TipoSolicitudID = 'T' AND m.DireccionAdquirente IS NOT NULL
    UNION ALL
    SELECT m.TipoSolicitudID, m.RutMeroTenedor AS RUT, m.NombreRazonSocialMeroTenedor AS RAZONSOCIAL, m.DireccionMeroTenedor AS DIRECCION,
      ISNULL(m.NumeroDireccionMeroTenedor, '') AS NUMERO, ISNULL(m.ComplementoMeroTenedor, '') AS COMPLEMENTO,
      m.ComunaMeroTenedor AS COMUNA, m.CiudadMeroTenedor AS CIUDAD, m.FechaCargaBanco AS FECHACARGABANCO
    FROM #Encontrados AS e
    JOIN dbo.Maestro AS m ON m.MaestroID = e.MaestroID
    WHERE m.TipoSolicitudID IN ('M', 'A') AND m.DireccionMeroTenedor IS NOT NULL
    UNION ALL
    SELECT 'D', d.RutCliente, d.RazonSocialCliente, d.DireccionCliente,
      ISNULL(d.NumeroDireccionCliente, ''), ISNULL(d.ComplementoDireccionCliente, ''),
      d.ComunaCliente, d.CiudadCliente, d.FechaCargaBanco
    FROM dbo.MaestroDocumentos AS d
    WHERE RIGHT('0' + d.RutCliente, 10) = @Buscado AND d.DireccionCliente IS NOT NULL
    UNION ALL
    SELECT 'D', c.RutCliente, c.NombreRazonSocialCliente, c.Direccion, NULL, NULL, c.Comuna, c.Ciudad, c.FechaCargaBanco
    FROM dbo.CargasDespachoCorreo AS c
    WHERE c.RutCliente IN (@Buscado, @SinCero) AND c.Direccion IS NOT NULL
  ) AS t
  ORDER BY FECHACARGABANCO DESC, TipoSolicitudID, RAZONSOCIAL, DIRECCION, NUMERO, COMPLEMENTO, COMUNA, CIUDAD
  OPTION (RECOMPILE);
END
GO

GRANT EXECUTE ON OBJECT::dbo.spTraeUltimaDireccionCliente_v2 TO rol_api_tramita;
GO
