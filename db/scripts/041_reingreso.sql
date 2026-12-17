-- 041: crea sp_ListaProductosPPU_v2 (columna con nombre) y da EXECUTE al rol de la API sobre los SP del "Formulario Reingreso" (frmReingreso.asp). No modifica SP existentes.
--
-- sp_ListaProductosPPU devuelve una columna sin nombre; el _v2 es igual pero la llama Producto.
-- Lo usarán todos los formularios de producto (aviso "Esta PPU Tiene los siguientes productos Ingresados").
--
-- SP usados sin cambios:
--   spTraeDatosReingreso   datos del Reingreso por PPU y cliente
--   spInsertReingreso      crea o modifica (busca la PPU sin filtrar por cliente: decisión del usuario, 2026-12-16)
--   spDeleteTransferencia  elimina el Maestro del cliente
--   spTraeDatosRechazo, spDeleteRechazos, spInsertRechazos  rechazos RNVM
--   spListaEstados, spObervacionesLimbo  listas del formulario
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.sp_ListaProductosPPU_v2
  @PPU varchar(10)
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

  SELECT CASE TipoSolicitudID
           WHEN 'P' THEN 'Primera Inscripcion'
           WHEN 'M' THEN 'Mera Tenencia'
           WHEN 'T' THEN 'Transferencia'
           WHEN 'A' THEN 'Alzamiento'
           WHEN 'R' THEN 'Reingreso'
           WHEN 'D' THEN 'Reingreso Mera Tenencia'
         END AS Producto
  FROM dbo.Maestro
  WHERE PPU = @PPU;
END
GO

GRANT EXECUTE ON OBJECT::dbo.sp_ListaProductosPPU_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spTraeDatosReingreso TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertReingreso TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spDeleteTransferencia TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spTraeDatosRechazo TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spDeleteRechazos TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertRechazos TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListaEstados TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spObervacionesLimbo TO rol_api_tramita;
GO
