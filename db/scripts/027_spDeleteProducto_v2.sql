-- 027: crea dbo.spDeleteProducto_v2: "Eliminar marcados" de Productos (lstProductos.asp): borra de Maestro los registros marcados que pertenecen al cliente activo. No toca spDeleteRecords (lo usa el ASP).
--
-- Por qué: el original arma 'delete from maestro where MaestroID in (' + @MaestroID + ')' con el
-- texto que llega del navegador (inyección SQL) y no comprueba el cliente.
-- Igual que el original: borra las filas de Maestro de los ID recibidos; @Status = cantidad borrada.
-- Diferencias: los ID se leen como números (un valor que no es número se rechaza), solo se borran
-- los del @ClienteID y todo ocurre en una transacción.
SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.spDeleteProducto_v2
    @ClienteID  numeric(18, 0),
    @MaestroIDs varchar(8000),  -- ID separados por coma, p. ej. '15,27,301'
    @Status     int OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @ids TABLE (MaestroID numeric(18, 0) PRIMARY KEY);
    DECLARE @resto varchar(8000) = @MaestroIDs + ',';
    DECLARE @pos int = CHARINDEX(',', @resto);
    DECLARE @valor varchar(20);

    WHILE @pos > 0
    BEGIN
        SET @valor = LTRIM(RTRIM(LEFT(@resto, @pos - 1)));
        IF @valor <> ''
        BEGIN
            IF @valor LIKE '%[^0-9]%' OR LEN(@valor) > 18
                THROW 50001, 'MaestroIDs contiene un valor que no es un ID.', 1;
            IF NOT EXISTS (SELECT 1 FROM @ids WHERE MaestroID = CAST(@valor AS numeric(18, 0)))
                INSERT INTO @ids (MaestroID) VALUES (CAST(@valor AS numeric(18, 0)));
        END
        SET @resto = SUBSTRING(@resto, @pos + 1, 8000);
        SET @pos = CHARINDEX(',', @resto);
    END

    BEGIN TRANSACTION;

    DELETE m
    FROM dbo.Maestro m
    JOIN @ids i ON i.MaestroID = m.MaestroID
    WHERE m.ClienteID = @ClienteID;

    SET @Status = @@ROWCOUNT;

    COMMIT TRANSACTION;
END
GO
