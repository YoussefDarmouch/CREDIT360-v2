EXEC(N'CREATE TRIGGER dbo.TR_application_documents_append_only ON dbo.application_documents AFTER UPDATE, DELETE AS BEGIN SET NOCOUNT ON; THROW 51017, ''Application contract documents are append-only; create a new revision instead.'', 1; END;');

EXEC(N'CREATE TRIGGER dbo.TR_digital_signatures_append_only ON dbo.digital_signatures AFTER UPDATE, DELETE AS BEGIN SET NOCOUNT ON; THROW 51018, ''Digital signatures are immutable.'', 1; END;');

EXEC(N'CREATE TRIGGER dbo.TR_stored_files_append_only ON dbo.stored_files AFTER UPDATE, DELETE AS BEGIN SET NOCOUNT ON; THROW 51019, ''Stored file metadata is immutable.'', 1; END;');
