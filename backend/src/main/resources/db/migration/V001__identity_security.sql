/* Identity, authorization catalog, sessions, reset tokens and audit.
   No account is provisioned here; in particular, no default administrator. */
CREATE TABLE dbo.roles (
    role_code NVARCHAR(32) NOT NULL CONSTRAINT PK_roles PRIMARY KEY,
    display_name NVARCHAR(100) NOT NULL,
    active BIT NOT NULL CONSTRAINT DF_roles_active DEFAULT (1),
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_roles_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00'))
);

CREATE TABLE dbo.permissions (
    permission_code NVARCHAR(100) NOT NULL CONSTRAINT PK_permissions PRIMARY KEY,
    domain_code NVARCHAR(50) NOT NULL,
    description NVARCHAR(300) NOT NULL,
    active BIT NOT NULL CONSTRAINT DF_permissions_active DEFAULT (1)
);

CREATE TABLE dbo.role_permissions (
    role_code NVARCHAR(32) NOT NULL,
    permission_code NVARCHAR(100) NOT NULL,
    granted_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_role_permissions_granted_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    granted_by_user_id BIGINT NULL,
    CONSTRAINT PK_role_permissions PRIMARY KEY (role_code, permission_code),
    CONSTRAINT FK_role_permissions_role FOREIGN KEY (role_code) REFERENCES dbo.roles(role_code),
    CONSTRAINT FK_role_permissions_permission FOREIGN KEY (permission_code) REFERENCES dbo.permissions(permission_code)
);

CREATE TABLE dbo.users (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_users PRIMARY KEY,
    email NVARCHAR(320) NOT NULL,
    email_normalized AS LOWER(LTRIM(RTRIM(email))) PERSISTED,
    full_name NVARCHAR(200) NOT NULL,
    password_hash NVARCHAR(255) NOT NULL,
    role_code NVARCHAR(32) NOT NULL,
    active BIT NOT NULL CONSTRAINT DF_users_active DEFAULT (1),
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_users_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    updated_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_users_updated_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT UQ_users_email_normalized UNIQUE (email_normalized),
    CONSTRAINT FK_users_role FOREIGN KEY (role_code) REFERENCES dbo.roles(role_code),
    CONSTRAINT CK_users_email_not_blank CHECK (LEN(LTRIM(RTRIM(email))) > 0),
    CONSTRAINT CK_users_full_name_not_blank CHECK (LEN(LTRIM(RTRIM(full_name))) > 0),
    CONSTRAINT CK_users_password_hash_not_blank CHECK (LEN(password_hash) > 0)
);

ALTER TABLE dbo.role_permissions
    ADD CONSTRAINT FK_role_permissions_granted_by FOREIGN KEY (granted_by_user_id) REFERENCES dbo.users(id);

CREATE INDEX IX_users_role_active ON dbo.users(role_code, active);

CREATE TABLE dbo.sessions (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_sessions PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_digest BINARY(32) NOT NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_sessions_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    expires_at DATETIMEOFFSET(7) NOT NULL,
    revoked_at DATETIMEOFFSET(7) NULL,
    CONSTRAINT UQ_sessions_token_digest UNIQUE (token_digest),
    CONSTRAINT FK_sessions_user FOREIGN KEY (user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_sessions_expiry CHECK (expires_at > created_at)
);
CREATE INDEX IX_sessions_user_expiry ON dbo.sessions(user_id, expires_at) INCLUDE (revoked_at);

CREATE TABLE dbo.password_reset_tokens (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_password_reset_tokens PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_digest BINARY(32) NOT NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_password_reset_tokens_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    expires_at DATETIMEOFFSET(7) NOT NULL,
    consumed_at DATETIMEOFFSET(7) NULL,
    CONSTRAINT UQ_password_reset_tokens_digest UNIQUE (token_digest),
    CONSTRAINT FK_password_reset_tokens_user FOREIGN KEY (user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_password_reset_tokens_expiry CHECK (expires_at > created_at)
);
CREATE INDEX IX_password_reset_tokens_user ON dbo.password_reset_tokens(user_id, created_at DESC);

/* Versioned rows retain previous limits. One active row per role. All values are MAD. */
CREATE TABLE dbo.financial_authorizations (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_financial_authorizations PRIMARY KEY,
    role_code NVARCHAR(32) NOT NULL,
    min_amount DECIMAL(19,2) NOT NULL CONSTRAINT DF_financial_authorizations_min DEFAULT (0),
    max_amount DECIMAL(19,2) NOT NULL,
    currency_code CHAR(3) NOT NULL CONSTRAINT DF_financial_authorizations_currency DEFAULT ('MAD'),
    can_validate BIT NOT NULL,
    active BIT NOT NULL CONSTRAINT DF_financial_authorizations_active DEFAULT (1),
    effective_from DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_financial_authorizations_from DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    effective_to DATETIMEOFFSET(7) NULL,
    changed_by_user_id BIGINT NULL,
    change_reason NVARCHAR(500) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT FK_financial_authorizations_role FOREIGN KEY (role_code) REFERENCES dbo.roles(role_code),
    CONSTRAINT FK_financial_authorizations_actor FOREIGN KEY (changed_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_financial_authorizations_range CHECK (min_amount >= 0 AND max_amount >= min_amount),
    CONSTRAINT CK_financial_authorizations_currency CHECK (currency_code = 'MAD'),
    CONSTRAINT CK_financial_authorizations_dates CHECK (effective_to IS NULL OR effective_to > effective_from)
);
CREATE UNIQUE INDEX UX_financial_authorizations_active_role ON dbo.financial_authorizations(role_code) WHERE active = 1;
CREATE INDEX IX_financial_authorizations_role_dates ON dbo.financial_authorizations(role_code, effective_from DESC);

CREATE TABLE dbo.system_parameters (
    parameter_key NVARCHAR(150) NOT NULL CONSTRAINT PK_system_parameters PRIMARY KEY,
    value_type NVARCHAR(20) NOT NULL,
    value_text NVARCHAR(MAX) NOT NULL,
    description NVARCHAR(500) NOT NULL,
    version INT NOT NULL CONSTRAINT DF_system_parameters_version DEFAULT (1),
    active BIT NOT NULL CONSTRAINT DF_system_parameters_active DEFAULT (1),
    changed_by_user_id BIGINT NULL,
    changed_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_system_parameters_changed_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT FK_system_parameters_actor FOREIGN KEY (changed_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_system_parameters_type CHECK (value_type IN ('STRING','INTEGER','DECIMAL','BOOLEAN','JSON')),
    CONSTRAINT CK_system_parameters_version CHECK (version > 0)
);

/* Append-only by application policy. Database grants must deny UPDATE/DELETE to runtime principals. */
CREATE TABLE dbo.audit_logs (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_audit_logs PRIMARY KEY,
    actor_user_id BIGINT NULL,
    action_code NVARCHAR(100) NOT NULL,
    entity_type NVARCHAR(100) NOT NULL,
    entity_reference NVARCHAR(150) NULL,
    details_json NVARCHAR(MAX) NULL,
    occurred_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_audit_logs_occurred_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    correlation_id UNIQUEIDENTIFIER NULL,
    CONSTRAINT FK_audit_logs_actor FOREIGN KEY (actor_user_id) REFERENCES dbo.users(id)
);
CREATE INDEX IX_audit_logs_occurred_at ON dbo.audit_logs(occurred_at DESC) INCLUDE (actor_user_id, action_code, entity_type);
CREATE INDEX IX_audit_logs_entity ON dbo.audit_logs(entity_type, entity_reference, occurred_at DESC);

