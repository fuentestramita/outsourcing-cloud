-- 058: claves con hash del sistema nuevo: tabla UserClave y los SP spLogin_v2, spGuardaClaveHash_v2, spListaClavesSinHash_v2 y spListaClavesHash_v2. No modifica la tabla Users ni SP existentes.
--
-- Users.password sigue en texto plano porque el ASP compara con ella (spLogin). El sistema nuevo guarda aquí
-- el hash argon2id de cada usuario y, desde que existe, solo usa el hash. La Extranet no participa: sus
-- usuarios están en LimboLogin.
--   ClaveHash         texto PHC ("$argon2id$v=19$m=…$sal$hash"): lleva la sal y los parámetros, así que sirve
--                     igual en otro servidor.
--   IgnoraMayusculas  1 = clave heredada de Users (spLogin no distingue mayúsculas: el hash es el de la clave
--                     en mayúsculas); 0 = clave cambiada en el sistema nuevo, exacta.
SET NOCOUNT ON;
GO

IF OBJECT_ID('dbo.UserClave', 'U') IS NULL
  CREATE TABLE dbo.UserClave (
    UserID numeric(18, 0) NOT NULL CONSTRAINT PK_UserClave PRIMARY KEY
      CONSTRAINT FK_UserClave_Users REFERENCES dbo.Users (UserID) ON DELETE CASCADE,
    ClaveHash varchar(255) NOT NULL,
    IgnoraMayusculas bit NOT NULL,
    FechaCambio datetime NOT NULL CONSTRAINT DF_UserClave_FechaCambio DEFAULT GETDATE()
  );
GO

-- Cuentas con ese nombre de usuario (puede haber más de una), su hash y si están en su horario (la misma
-- condición de spLogin). La clave la comprueba la API; nunca devuelve Users.password.
CREATE OR ALTER PROCEDURE dbo.spLogin_v2
  @Usuario varchar(50)
AS
BEGIN
  SET NOCOUNT ON;
  SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
  SET DATEFIRST 1;

  SELECT
    u.UserID,
    u.UserName,
    u.Nombre,
    u.Perfil,
    c.ClaveHash,
    c.IgnoraMayusculas,
    EnHorario = CAST(CASE
      WHEN CONVERT(datetime, CONVERT(varchar, GETDATE(), 108), 108)
             BETWEEN CONVERT(datetime, CONVERT(varchar, u.HoraInicio, 108), 108)
                 AND CONVERT(datetime, CONVERT(varchar, u.HoraFin, 108), 108)
        AND SUBSTRING(u.DiasSemana, DATEPART(dw, GETDATE()), 1) = '1'
      THEN 1 ELSE 0 END AS bit)
  FROM dbo.Users AS u
    LEFT JOIN dbo.UserClave AS c ON c.UserID = u.UserID
  WHERE u.UserName = @Usuario
  ORDER BY u.UserID;
END
GO

-- Guarda el hash de un usuario. @SoloSiFalta = 1 no reemplaza uno existente.
-- @Status: 1 guardado, 0 ya tenía hash, -1 el usuario no existe.
CREATE OR ALTER PROCEDURE dbo.spGuardaClaveHash_v2
  @UserID numeric(18, 0),
  @ClaveHash varchar(255),
  @IgnoraMayusculas bit,
  @SoloSiFalta bit,
  @Status int OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;

  IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE UserID = @UserID)
  BEGIN
    SET @Status = -1;
    RETURN;
  END;

  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM dbo.UserClave WITH (UPDLOCK, HOLDLOCK) WHERE UserID = @UserID)
  BEGIN
    INSERT INTO dbo.UserClave (UserID, ClaveHash, IgnoraMayusculas)
    VALUES (@UserID, @ClaveHash, @IgnoraMayusculas);
    SET @Status = 1;
  END
  ELSE IF @SoloSiFalta = 1
    SET @Status = 0;
  ELSE
  BEGIN
    UPDATE dbo.UserClave
    SET ClaveHash = @ClaveHash, IgnoraMayusculas = @IgnoraMayusculas, FechaCambio = GETDATE()
    WHERE UserID = @UserID;
    SET @Status = 1;
  END;
  COMMIT TRANSACTION;
END
GO

-- Solo para la herramienta "npm run claves:migrar" (devuelve claves en texto plano): la API no tiene permiso.
CREATE OR ALTER PROCEDURE dbo.spListaClavesSinHash_v2
AS
BEGIN
  SET NOCOUNT ON;
  SELECT u.UserID, Clave = u.password
  FROM dbo.Users AS u
  WHERE u.password <> ''
    AND NOT EXISTS (SELECT 1 FROM dbo.UserClave AS c WHERE c.UserID = u.UserID)
  ORDER BY u.UserID;
END
GO

-- Solo para exportar los hash a otro servidor con la misma herramienta.
CREATE OR ALTER PROCEDURE dbo.spListaClavesHash_v2
AS
BEGIN
  SET NOCOUNT ON;
  SELECT c.UserID, u.UserName, c.ClaveHash, c.IgnoraMayusculas
  FROM dbo.UserClave AS c
    JOIN dbo.Users AS u ON u.UserID = c.UserID
  ORDER BY c.UserID;
END
GO

-- Rol sin miembros: se agrega el usuario de la API solo mientras se ejecuta la herramienta
-- (docs/modulos/cambio-clave.md).
IF DATABASE_PRINCIPAL_ID('rol_migra_claves') IS NULL CREATE ROLE rol_migra_claves;
GO

GRANT EXECUTE ON OBJECT::dbo.spLogin_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spGuardaClaveHash_v2 TO rol_api_tramita;
GRANT EXECUTE ON OBJECT::dbo.spListaClavesSinHash_v2 TO rol_migra_claves;
GRANT EXECUTE ON OBJECT::dbo.spListaClavesHash_v2 TO rol_migra_claves;
GRANT EXECUTE ON OBJECT::dbo.spGuardaClaveHash_v2 TO rol_migra_claves;
GO
