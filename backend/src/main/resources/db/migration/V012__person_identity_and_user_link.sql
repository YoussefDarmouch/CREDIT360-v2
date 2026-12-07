CREATE TABLE dbo.person (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_person PRIMARY KEY,
    first_name NVARCHAR(100) NULL,
    last_name NVARCHAR(100) NULL,
    professional_registration NVARCHAR(80) NULL,
    professional_email NVARCHAR(320) NOT NULL,
    professional_email_normalized AS LOWER(LTRIM(RTRIM(professional_email))) PERSISTED,
    professional_registration_normalized AS UPPER(LTRIM(RTRIM(professional_registration))) PERSISTED,
    professional_phone NVARCHAR(40) NULL,
    professional_function NVARCHAR(160) NULL,
    profile_photo_reference NVARCHAR(500) NULL,
    legacy_display_name NVARCHAR(200) NULL,
    migration_user_id BIGINT NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_person_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    updated_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_person_updated_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT UQ_person_email UNIQUE (professional_email_normalized),
    CONSTRAINT CK_person_email CHECK (LEN(LTRIM(RTRIM(professional_email))) > 0),
    CONSTRAINT CK_person_first_name CHECK (first_name IS NULL OR LEN(LTRIM(RTRIM(first_name))) > 0),
    CONSTRAINT CK_person_last_name CHECK (last_name IS NULL OR LEN(LTRIM(RTRIM(last_name))) > 0),
    CONSTRAINT CK_person_registration CHECK (professional_registration IS NULL OR LEN(LTRIM(RTRIM(professional_registration))) > 0)
);
CREATE UNIQUE INDEX UX_person_registration ON dbo.person(professional_registration_normalized)
    WHERE professional_registration IS NOT NULL;

ALTER TABLE dbo.users ADD person_id BIGINT NULL, last_login_at DATETIMEOFFSET(7) NULL,
    password_changed_at DATETIMEOFFSET(7) NULL;
GO

INSERT INTO dbo.person (professional_email, legacy_display_name, migration_user_id, created_at, updated_at)
SELECT email, full_name, id, created_at, updated_at FROM dbo.users;

UPDATE u SET person_id = p.id FROM dbo.users u JOIN dbo.person p ON p.migration_user_id = u.id;
IF EXISTS (SELECT 1 FROM dbo.users WHERE person_id IS NULL)
    THROW 51012, 'Person migration left an unlinked user', 1;

ALTER TABLE dbo.person DROP COLUMN migration_user_id;
ALTER TABLE dbo.users ALTER COLUMN person_id BIGINT NOT NULL;
ALTER TABLE dbo.users ADD CONSTRAINT FK_users_person FOREIGN KEY (person_id) REFERENCES dbo.person(id);
ALTER TABLE dbo.users ADD CONSTRAINT UQ_users_person UNIQUE (person_id);
