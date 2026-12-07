/*
 * PHASE 01 preparation template only; this script is NOT run by the application
 * or by tests. Review it against the target SQL Server and execute manually
 * with an approved DBA account. Existing databases are left untouched.
 */
IF DB_ID(N'credit360_db') IS NULL
BEGIN
    CREATE DATABASE [credit360_db];
END;
GO

IF DB_ID(N'credit360_test') IS NULL
BEGIN
    CREATE DATABASE [credit360_test];
END;
GO
