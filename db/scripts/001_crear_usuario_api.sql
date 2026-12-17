-- 001: crea el login y el usuario de la API y el rol rol_api_tramita, sin ningún permiso (los EXECUTE se otorgan por módulo en scripts siguientes).
-- Variables sqlcmd: API_DB_USER, API_DB_PASSWORD. Ejecutar conectado a la BD outsourcing.
SET NOCOUNT ON;

IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'$(API_DB_USER)')
BEGIN
    CREATE LOGIN [$(API_DB_USER)]
        WITH PASSWORD = N'$(API_DB_PASSWORD)',
             CHECK_POLICY = ON,
             DEFAULT_DATABASE = [outsourcing];
END;

IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'$(API_DB_USER)')
BEGIN
    CREATE USER [$(API_DB_USER)] FOR LOGIN [$(API_DB_USER)];
END;

-- Rol con los permisos de la API. Solo EXECUTE sobre SP concretos; nunca db_datareader/db_owner.
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'rol_api_tramita' AND type = 'R')
BEGIN
    CREATE ROLE [rol_api_tramita];
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.database_role_members rm
    JOIN sys.database_principals r ON r.principal_id = rm.role_principal_id
    JOIN sys.database_principals u ON u.principal_id = rm.member_principal_id
    WHERE r.name = N'rol_api_tramita' AND u.name = N'$(API_DB_USER)'
)
BEGIN
    ALTER ROLE [rol_api_tramita] ADD MEMBER [$(API_DB_USER)];
END;

-- Plantilla para los scripts de cada módulo (002 en adelante):
-- GRANT EXECUTE ON OBJECT::dbo.spu_SEL_PropuestasServicios TO [rol_api_tramita];
