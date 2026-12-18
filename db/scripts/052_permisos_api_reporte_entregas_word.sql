-- 052: da EXECUTE al rol de la API sobre los SP de "Generar Word" e "Imprimir" de Reporte de Entregas (lstReporteEntrega.asp). No crea ni modifica SP.
--
-- Los SP se usan sin cambios: solo leen, reciben todo por parámetro (cliente, N° de entrega y año) y
-- no tienen SQL dinámico. No sirve spListadoEntrega_v2 (047): estas hojas muestran la fecha de ingreso
-- al RNVM, no la de recepción del banco, y la de Transferencia junta Transferencia y Transferencia Banco.
--   spGetListadoEntregaWord     Primera Inscripción
--   spGetListadoEntregaTRWord   Transferencia y Transferencia Banco
--   spGetListadoEntregaRIWord   Reingreso
SET NOCOUNT ON;
GO

GRANT EXECUTE ON OBJECT::dbo.spGetListadoEntregaWord TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGetListadoEntregaTRWord TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGetListadoEntregaRIWord TO rol_api_tramita;
GO
