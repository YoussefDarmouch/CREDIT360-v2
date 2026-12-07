/*
 * PHASE 01 template only; NOT executed.
 * A DBA creates the SQL Server logins using an approved secure credential
 * process. Do not put passwords in SQL files, command history, or Git.
 * Replace each login reference with the approved dedicated login identifier.
 * Run only after the corresponding database exists. Revisit exact DDL grants
 * when PHASE 02 defines the Flyway migrations.
 */
USE [credit360_db];
GO
CREATE USER [credit360_runtime] FOR LOGIN [credit360_runtime_login] WITH DEFAULT_SCHEMA = [dbo];
CREATE ROLE [credit360_runtime_role];
GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::[dbo] TO [credit360_runtime_role];
ALTER ROLE [credit360_runtime_role] ADD MEMBER [credit360_runtime];
GO
CREATE USER [credit360_migrator] FOR LOGIN [credit360_migrator_login] WITH DEFAULT_SCHEMA = [dbo];
CREATE ROLE [credit360_migrator_role];
GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::[dbo] TO [credit360_migrator_role];
GRANT CREATE TABLE TO [credit360_migrator_role];
GRANT ALTER, REFERENCES ON SCHEMA::[dbo] TO [credit360_migrator_role];
ALTER ROLE [credit360_migrator_role] ADD MEMBER [credit360_migrator];
GO

USE [credit360_test];
GO
CREATE USER [credit360_test_runtime] FOR LOGIN [credit360_test_runtime_login] WITH DEFAULT_SCHEMA = [dbo];
CREATE ROLE [credit360_test_runtime_role];
GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::[dbo] TO [credit360_test_runtime_role];
ALTER ROLE [credit360_test_runtime_role] ADD MEMBER [credit360_test_runtime];
GO
CREATE USER [credit360_test_migrator] FOR LOGIN [credit360_test_migrator_login] WITH DEFAULT_SCHEMA = [dbo];
CREATE ROLE [credit360_test_migrator_role];
GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::[dbo] TO [credit360_test_migrator_role];
GRANT CREATE TABLE TO [credit360_test_migrator_role];
GRANT ALTER, REFERENCES ON SCHEMA::[dbo] TO [credit360_test_migrator_role];
ALTER ROLE [credit360_test_migrator_role] ADD MEMBER [credit360_test_migrator];
GO
