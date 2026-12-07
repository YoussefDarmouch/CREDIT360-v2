/*
 * Read-only effective-permission audit. Run in SSMS as a DBA/sysadmin.
 * No passwords are used. EXECUTE AS LOGIN requires IMPERSONATE ANY LOGIN
 * (sysadmin has it); every impersonation is immediately reverted.
 */
SET NOCOUNT ON;

/* Dedicated accounts must not inherit server-level administrative roles. */
SELECT sp.name AS login_name, sr.name AS server_role, sp.is_disabled
FROM sys.server_principals sp
LEFT JOIN sys.server_role_members srm ON srm.member_principal_id = sp.principal_id
LEFT JOIN sys.server_principals sr ON sr.principal_id = srm.role_principal_id
WHERE sp.name IN (N'credit360_runtime_login', N'credit360_migrator_login',
                  N'credit360_test_runtime_login', N'credit360_test_migrator_login')
ORDER BY sp.name, sr.name;

/* Mappings in both databases expose accidental cross-environment principals. */
USE [credit360_db];
SELECT DB_NAME() AS database_name, dp.name AS database_user, sp.name AS login_name
FROM sys.database_principals dp
JOIN sys.server_principals sp ON sp.sid = dp.sid
WHERE sp.name IN (N'credit360_runtime_login', N'credit360_migrator_login',
                  N'credit360_test_runtime_login', N'credit360_test_migrator_login');
GO
USE [credit360_test];
SELECT DB_NAME() AS database_name, dp.name AS database_user, sp.name AS login_name
FROM sys.database_principals dp
JOIN sys.server_principals sp ON sp.sid = dp.sid
WHERE sp.name IN (N'credit360_runtime_login', N'credit360_migrator_login',
                  N'credit360_test_runtime_login', N'credit360_test_migrator_login');
GO

/* Effective permissions for the development runtime login, from its database. */
USE [credit360_db];
EXECUTE AS LOGIN = N'credit360_runtime_login';
SELECT N'credit360_runtime_login' AS login_name, DB_NAME() AS current_database,
       USER_NAME() AS database_user, HAS_DBACCESS(N'credit360_test') AS can_access_test_db,
       HAS_PERMS_BY_NAME(N'dbo.audit_logs', N'OBJECT', N'SELECT') AS audit_select,
       HAS_PERMS_BY_NAME(N'dbo.audit_logs', N'OBJECT', N'INSERT') AS audit_insert,
       HAS_PERMS_BY_NAME(N'dbo.audit_logs', N'OBJECT', N'UPDATE') AS audit_update,
       HAS_PERMS_BY_NAME(N'dbo.audit_logs', N'OBJECT', N'DELETE') AS audit_delete,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'SELECT') AS flyway_select,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'INSERT') AS flyway_insert,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'UPDATE') AS flyway_update,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'DELETE') AS flyway_delete,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE TABLE') AS create_table,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE VIEW') AS create_view,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE PROCEDURE') AS create_procedure,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE FUNCTION') AS create_function,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE SCHEMA') AS create_schema,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE TYPE') AS create_type,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE SEQUENCE') AS create_sequence,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'ALTER ANY SCHEMA') AS alter_any_schema,
       HAS_PERMS_BY_NAME(N'dbo', N'SCHEMA', N'ALTER') AS alter_dbo,
       IS_MEMBER(N'db_owner') AS is_db_owner, IS_MEMBER(N'db_ddladmin') AS is_db_ddladmin,
       IS_MEMBER(N'db_securityadmin') AS is_db_securityadmin, IS_MEMBER(N'db_accessadmin') AS is_db_accessadmin;
REVERT;
GO

/* Effective permissions for the development migrator login. */
USE [credit360_db];
EXECUTE AS LOGIN = N'credit360_migrator_login';
SELECT N'credit360_migrator_login' AS login_name, DB_NAME() AS current_database,
       USER_NAME() AS database_user, HAS_DBACCESS(N'credit360_test') AS can_access_test_db,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE TABLE') AS create_table,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'ALTER ANY SCHEMA') AS alter_any_schema,
       HAS_PERMS_BY_NAME(N'dbo', N'SCHEMA', N'ALTER') AS alter_dbo,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'INSERT') AS flyway_insert,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'SELECT') AS flyway_select,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'UPDATE') AS flyway_update,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'DELETE') AS flyway_delete,
       IS_MEMBER(N'db_owner') AS is_db_owner, IS_MEMBER(N'db_ddladmin') AS is_db_ddladmin,
       IS_MEMBER(N'db_securityadmin') AS is_db_securityadmin, IS_MEMBER(N'db_accessadmin') AS is_db_accessadmin;
REVERT;
GO

/* Effective permissions for the test runtime login. */
USE [credit360_test];
EXECUTE AS LOGIN = N'credit360_test_runtime_login';
SELECT N'credit360_test_runtime_login' AS login_name, DB_NAME() AS current_database,
       USER_NAME() AS database_user, HAS_DBACCESS(N'credit360_db') AS can_access_dev_db,
       HAS_PERMS_BY_NAME(N'dbo.audit_logs', N'OBJECT', N'SELECT') AS audit_select,
       HAS_PERMS_BY_NAME(N'dbo.audit_logs', N'OBJECT', N'INSERT') AS audit_insert,
       HAS_PERMS_BY_NAME(N'dbo.audit_logs', N'OBJECT', N'UPDATE') AS audit_update,
       HAS_PERMS_BY_NAME(N'dbo.audit_logs', N'OBJECT', N'DELETE') AS audit_delete,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'SELECT') AS flyway_select,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'INSERT') AS flyway_insert,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'UPDATE') AS flyway_update,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'DELETE') AS flyway_delete,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE TABLE') AS create_table,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE VIEW') AS create_view,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE PROCEDURE') AS create_procedure,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE FUNCTION') AS create_function,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE SCHEMA') AS create_schema,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE TYPE') AS create_type,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE SEQUENCE') AS create_sequence,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'ALTER ANY SCHEMA') AS alter_any_schema,
       HAS_PERMS_BY_NAME(N'dbo', N'SCHEMA', N'ALTER') AS alter_dbo,
       IS_MEMBER(N'db_owner') AS is_db_owner, IS_MEMBER(N'db_ddladmin') AS is_db_ddladmin,
       IS_MEMBER(N'db_securityadmin') AS is_db_securityadmin, IS_MEMBER(N'db_accessadmin') AS is_db_accessadmin;
REVERT;
GO

/* Effective permissions for the test migrator login. */
USE [credit360_test];
EXECUTE AS LOGIN = N'credit360_test_migrator_login';
SELECT N'credit360_test_migrator_login' AS login_name, DB_NAME() AS current_database,
       USER_NAME() AS database_user, HAS_DBACCESS(N'credit360_db') AS can_access_dev_db,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'CREATE TABLE') AS create_table,
       HAS_PERMS_BY_NAME(DB_NAME(), N'DATABASE', N'ALTER ANY SCHEMA') AS alter_any_schema,
       HAS_PERMS_BY_NAME(N'dbo', N'SCHEMA', N'ALTER') AS alter_dbo,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'INSERT') AS flyway_insert,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'SELECT') AS flyway_select,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'UPDATE') AS flyway_update,
       HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history', N'OBJECT', N'DELETE') AS flyway_delete,
       IS_MEMBER(N'db_owner') AS is_db_owner, IS_MEMBER(N'db_ddladmin') AS is_db_ddladmin,
       IS_MEMBER(N'db_securityadmin') AS is_db_securityadmin, IS_MEMBER(N'db_accessadmin') AS is_db_accessadmin;
REVERT;
GO
