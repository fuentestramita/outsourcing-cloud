-- 021: otorga al rol rol_api_tramita EXECUTE sobre los SP de la pantalla Control de pagos (lstControlPagos y lstControlPagosExcel). Requiere 001, 018, 019 y 020. La función 017 no necesita permiso: la usan los SP (encadenamiento de propiedad).
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spListadoControlPago_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGrabaReembolso_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGrabaCobros_v2 TO rol_api_tramita;
