-- Verify effective permissions for the local SQL Server login on credit360_db and credit360_test.

USE credit360_db;
GO
SELECT DB_NAME() AS database_name, dp.name AS user_name, r.name AS role_name
FROM sys.database_principals dp
LEFT JOIN sys.database_role_members drm ON dp.principal_id = drm.member_principal_id
LEFT JOIN sys.database_principals r ON drm.role_principal_id = r.principal_id
WHERE dp.name = N'root';
GO

USE credit360_test;
GO
SELECT DB_NAME() AS database_name, dp.name AS user_name, r.name AS role_name
FROM sys.database_principals dp
LEFT JOIN sys.database_role_members drm ON dp.principal_id = drm.member_principal_id
LEFT JOIN sys.database_principals r ON drm.role_principal_id = r.principal_id
WHERE dp.name = N'root';
GO
