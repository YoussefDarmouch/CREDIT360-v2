-- Provision a single local SQL Server login (e.g. root) with permissions limited to credit360_db and credit360_test.
-- Replace <PASSWORD> with your local password before executing as sysadmin.

USE master;
GO

IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'root')
BEGIN
    CREATE LOGIN [root] WITH PASSWORD = N'<PASSWORD>', CHECK_POLICY = ON, CHECK_EXPIRATION = OFF;
END
GO

USE credit360_db;
GO
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'root')
BEGIN
    CREATE USER [root] FOR LOGIN [root];
END
ALTER ROLE db_owner ADD MEMBER [root];
GO

USE credit360_test;
GO
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'root')
BEGIN
    CREATE USER [root] FOR LOGIN [root];
END
ALTER ROLE db_owner ADD MEMBER [root];
GO
