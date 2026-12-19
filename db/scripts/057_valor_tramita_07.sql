-- 057: agrega el monto 0,7 a la lista "Valor Tramita" con el SP del botón "+" (spCMBInsertValorTramita). Se puede repetir.
--
-- Es el valor inicial de Transferencia a Banco para los clientes 2 y 5 (frmTransferenciaBanco.asp); sin él en
-- la lista, la pantalla quedaba en 0 (decisión del usuario, 2026-12-18). La lista es común a los formularios
-- que la usan, también a los del ASP.
SET NOCOUNT ON;
GO

DECLARE @Status varchar(15);
EXEC dbo.spCMBInsertValorTramita @valorMonto = '0,7', @Status = @Status OUTPUT;
-- -100: ya existía.
IF @Status IS NULL OR @Status = '-200' THROW 50057, 'No se pudo agregar el monto 0,7', 1;
PRINT 'Valor Tramita 0,7: ' + CASE @Status WHEN '-100' THEN 'ya existía' ELSE 'agregado' END;
GO
