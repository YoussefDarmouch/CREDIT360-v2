CREATE TABLE dbo.application_analyses (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_application_analyses PRIMARY KEY,
    application_id BIGINT NOT NULL,
    analyst_user_id BIGINT NOT NULL,
    revision_number INT NOT NULL,
    debt_ratio DECIMAL(12,6) NOT NULL,
    estimated_monthly_payment DECIMAL(19,2) NOT NULL,
    repayment_capacity DECIMAL(19,2) NOT NULL,
    eligible BIT NOT NULL,
    observations NVARCHAR(MAX) NULL,
    completed BIT NOT NULL CONSTRAINT DF_application_analyses_completed DEFAULT (0),
    analyzed_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_application_analyses_analyzed_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT UQ_application_analyses_revision UNIQUE (application_id, revision_number),
    CONSTRAINT UQ_application_analyses_id_application UNIQUE (id, application_id),
    CONSTRAINT FK_application_analyses_application FOREIGN KEY (application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT FK_application_analyses_analyst FOREIGN KEY (analyst_user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_application_analyses_values CHECK (revision_number > 0 AND debt_ratio >= 0 AND estimated_monthly_payment >= 0 AND repayment_capacity >= 0)
);
CREATE INDEX IX_application_analyses_application_date ON dbo.application_analyses(application_id, analyzed_at DESC);

CREATE TABLE dbo.application_complements (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_application_complements PRIMARY KEY,
    application_id BIGINT NOT NULL,
    requested_by_user_id BIGINT NOT NULL,
    reason NVARCHAR(2000) NOT NULL,
    status_code NVARCHAR(20) NOT NULL CONSTRAINT DF_application_complements_status DEFAULT (N'EN_ATTENTE'),
    response_text NVARCHAR(2000) NULL,
    requested_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_application_complements_requested_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    responded_at DATETIMEOFFSET(7) NULL,
    closed_at DATETIMEOFFSET(7) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT UQ_application_complements_id_application UNIQUE (id, application_id),
    CONSTRAINT FK_application_complements_application FOREIGN KEY (application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT FK_application_complements_requester FOREIGN KEY (requested_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_application_complements_reason CHECK (LEN(LTRIM(RTRIM(reason))) > 0),
    CONSTRAINT CK_application_complements_status CHECK (status_code IN (N'EN_ATTENTE',N'REPONDU',N'CLOTURE'))
);
CREATE INDEX IX_application_complements_application_status ON dbo.application_complements(application_id, status_code, requested_at);

CREATE TABLE dbo.complement_requirements (
    complement_id BIGINT NOT NULL,
    application_id BIGINT NOT NULL,
    requirement_id BIGINT NOT NULL,
    CONSTRAINT PK_complement_requirements PRIMARY KEY (complement_id, requirement_id),
    CONSTRAINT FK_complement_requirements_complement_application FOREIGN KEY (complement_id, application_id) REFERENCES dbo.application_complements(id, application_id),
    CONSTRAINT FK_complement_requirements_requirement_application FOREIGN KEY (requirement_id, application_id) REFERENCES dbo.application_requirements(id, application_id)
);

CREATE TABLE dbo.application_decisions (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_application_decisions PRIMARY KEY,
    application_id BIGINT NOT NULL,
    application_creator_user_id BIGINT NOT NULL,
    analysis_id BIGINT NOT NULL,
    decided_by_user_id BIGINT NOT NULL,
    decision_type NVARCHAR(30) NOT NULL,
    reason NVARCHAR(2000) NULL,
    approved_amount DECIMAL(19,2) NULL,
    approved_duration_months INT NULL,
    approved_annual_rate DECIMAL(9,6) NULL,
    authorization_snapshot_amount DECIMAL(19,2) NOT NULL,
    currency_code CHAR(3) NOT NULL CONSTRAINT DF_application_decisions_currency DEFAULT ('MAD'),
    decided_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_application_decisions_decided_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT FK_application_decisions_application FOREIGN KEY (application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT FK_application_decisions_application_creator FOREIGN KEY (application_id, application_creator_user_id) REFERENCES dbo.credit_applications(id, created_by_user_id),
    CONSTRAINT FK_application_decisions_analysis_application FOREIGN KEY (analysis_id, application_id) REFERENCES dbo.application_analyses(id, application_id),
    CONSTRAINT FK_application_decisions_actor FOREIGN KEY (decided_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_application_decisions_type CHECK (decision_type IN (N'VALIDATION',N'REFUS',N'AJOURNEMENT',N'DEMANDE_COMPLEMENT')),
    CONSTRAINT CK_application_decisions_values CHECK (
        (decision_type = N'VALIDATION' AND approved_amount > 0 AND approved_duration_months > 0 AND approved_annual_rate >= 0)
        OR (decision_type <> N'VALIDATION' AND approved_amount IS NULL AND approved_duration_months IS NULL AND approved_annual_rate IS NULL)),
    CONSTRAINT CK_application_decisions_reason CHECK (decision_type = N'VALIDATION' OR LEN(LTRIM(RTRIM(ISNULL(reason,N'')))) > 0),
    CONSTRAINT CK_application_decisions_authorization CHECK (authorization_snapshot_amount >= 0 AND currency_code = 'MAD'),
    CONSTRAINT CK_application_decisions_separation CHECK (decision_type <> N'VALIDATION' OR application_creator_user_id <> decided_by_user_id)
);
CREATE INDEX IX_application_decisions_application_date ON dbo.application_decisions(application_id, decided_at DESC);
CREATE UNIQUE INDEX UX_application_decisions_final_validation ON dbo.application_decisions(application_id) WHERE decision_type = N'VALIDATION';

CREATE TABLE dbo.application_status_history (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_application_status_history PRIMARY KEY,
    application_id BIGINT NOT NULL,
    actor_user_id BIGINT NULL,
    old_status NVARCHAR(40) NULL,
    new_status NVARCHAR(40) NOT NULL,
    action_code NVARCHAR(100) NOT NULL,
    comment NVARCHAR(1000) NULL,
    occurred_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_application_status_history_occurred_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT FK_application_status_history_application FOREIGN KEY (application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT FK_application_status_history_actor FOREIGN KEY (actor_user_id) REFERENCES dbo.users(id)
);
CREATE INDEX IX_application_status_history_application_date ON dbo.application_status_history(application_id, occurred_at);
