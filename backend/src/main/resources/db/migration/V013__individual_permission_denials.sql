CREATE TABLE dbo.user_permissions (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_user_permissions PRIMARY KEY,
    user_id BIGINT NOT NULL,
    permission_code NVARCHAR(100) NOT NULL,
    effect NVARCHAR(8) NOT NULL CONSTRAINT DF_user_permissions_effect DEFAULT (N'DENY'),
    created_by BIGINT NOT NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_user_permissions_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    updated_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_user_permissions_updated_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT FK_user_permissions_user FOREIGN KEY (user_id) REFERENCES dbo.users(id),
    CONSTRAINT FK_user_permissions_permission FOREIGN KEY (permission_code) REFERENCES dbo.permissions(permission_code),
    CONSTRAINT FK_user_permissions_created_by FOREIGN KEY (created_by) REFERENCES dbo.users(id),
    CONSTRAINT UQ_user_permissions_user_permission UNIQUE (user_id, permission_code),
    CONSTRAINT CK_user_permissions_deny_only CHECK (effect = N'DENY')
);
CREATE INDEX IX_user_permissions_user ON dbo.user_permissions(user_id) INCLUDE (permission_code);
