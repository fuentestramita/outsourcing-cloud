-- 002: otorga al rol rol_api_tramita EXECUTE sobre los SP de la Fase 1 (login, horario, traza y lista de clientes). Requiere 001.
SET NOCOUNT ON;

GRANT EXECUTE ON OBJECT::dbo.spLogin TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spInsertUserTrace TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spValidaHorario TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListaClientes TO rol_api_tramita;
