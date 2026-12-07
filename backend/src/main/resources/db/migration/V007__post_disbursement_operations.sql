CREATE TABLE dbo.collaterals (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_collaterals PRIMARY KEY,
    credit_id BIGINT NOT NULL,
    collateral_type NVARCHAR(50) NOT NULL,
    description NVARCHAR(1000) NOT NULL,
    status_code NVARCHAR(20) NOT NULL CONSTRAINT DF_collaterals_status DEFAULT (N'ACTIVE'),
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_collaterals_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT FK_collaterals_credit FOREIGN KEY (credit_id) REFERENCES dbo.credits(id),
    CONSTRAINT CK_collaterals_status CHECK (status_code IN (N'ACTIVE',N'LIBEREE'))
);
CREATE INDEX IX_collaterals_credit_status ON dbo.collaterals(credit_id, status_code);

CREATE TABLE dbo.delinquency_alerts (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_delinquency_alerts PRIMARY KEY,
    installment_id BIGINT NOT NULL,
    opened_on DATE NOT NULL,
    days_late_at_last_check INT NOT NULL,
    level_code NVARCHAR(30) NOT NULL,
    status_code NVARCHAR(20) NOT NULL CONSTRAINT DF_delinquency_alerts_status DEFAULT (N'OUVERTE'),
    regularized_at DATETIMEOFFSET(7) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT FK_delinquency_alerts_installment FOREIGN KEY (installment_id) REFERENCES dbo.installments(id),
    CONSTRAINT CK_delinquency_alerts_level CHECK (level_code IN (N'PREMIER_IMPAYE',N'DEUXIEME_IMPAYE',N'TROISIEME_IMPAYE')),
    CONSTRAINT CK_delinquency_alerts_status CHECK (status_code IN (N'OUVERTE',N'REGULARISEE')),
    CONSTRAINT CK_delinquency_alerts_days CHECK (days_late_at_last_check >= 0)
);
CREATE UNIQUE INDEX UX_delinquency_alerts_open_installment ON dbo.delinquency_alerts(installment_id) WHERE status_code = N'OUVERTE';
CREATE INDEX IX_delinquency_alerts_status_opened ON dbo.delinquency_alerts(status_code, opened_on);

CREATE TABLE dbo.collection_actions (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_collection_actions PRIMARY KEY,
    alert_id BIGINT NOT NULL,
    actor_user_id BIGINT NOT NULL,
    action_type NVARCHAR(30) NOT NULL,
    reason NVARCHAR(1500) NOT NULL,
    file_id UNIQUEIDENTIFIER NULL,
    occurred_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_collection_actions_occurred_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT FK_collection_actions_alert FOREIGN KEY (alert_id) REFERENCES dbo.delinquency_alerts(id),
    CONSTRAINT FK_collection_actions_actor FOREIGN KEY (actor_user_id) REFERENCES dbo.users(id),
    CONSTRAINT FK_collection_actions_file FOREIGN KEY (file_id) REFERENCES dbo.stored_files(id),
    CONSTRAINT CK_collection_actions_type CHECK (action_type IN (N'RELANCE',N'MISE_EN_DEMEURE',N'PROCEDURE')),
    CONSTRAINT CK_collection_actions_reason CHECK (LEN(LTRIM(RTRIM(reason))) > 0)
);
CREATE INDEX IX_collection_actions_alert_date ON dbo.collection_actions(alert_id, occurred_at DESC);

CREATE TABLE dbo.top_up_requests (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_top_up_requests PRIMARY KEY,
    reference NVARCHAR(40) NOT NULL,
    existing_credit_id BIGINT NOT NULL,
    new_application_id BIGINT NOT NULL,
    requested_by_user_id BIGINT NOT NULL,
    decided_by_user_id BIGINT NULL,
    outstanding_balance_snapshot DECIMAL(19,2) NOT NULL,
    new_financing_amount DECIMAL(19,2) NOT NULL,
    fees_amount DECIMAL(19,2) NOT NULL,
    insurance_amount DECIMAL(19,2) NOT NULL,
    status_code NVARCHAR(20) NOT NULL CONSTRAINT DF_top_up_requests_status DEFAULT (N'EN_ATTENTE'),
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_top_up_requests_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    decided_at DATETIMEOFFSET(7) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT UQ_top_up_requests_reference UNIQUE (reference),
    CONSTRAINT UQ_top_up_requests_new_application UNIQUE (new_application_id),
    CONSTRAINT FK_top_up_requests_existing_credit FOREIGN KEY (existing_credit_id) REFERENCES dbo.credits(id),
    CONSTRAINT FK_top_up_requests_new_application FOREIGN KEY (new_application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT FK_top_up_requests_requester FOREIGN KEY (requested_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT FK_top_up_requests_decider FOREIGN KEY (decided_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_top_up_requests_amounts CHECK (outstanding_balance_snapshot >= 0 AND new_financing_amount > 0 AND fees_amount >= 0 AND insurance_amount >= 0),
    CONSTRAINT CK_top_up_requests_status CHECK (status_code IN (N'EN_ATTENTE',N'VALIDEE',N'REFUSEE',N'EXECUTEE'))
);
CREATE UNIQUE INDEX UX_top_up_requests_open_credit ON dbo.top_up_requests(existing_credit_id) WHERE status_code = N'EN_ATTENTE';
CREATE INDEX IX_top_up_requests_status_created ON dbo.top_up_requests(status_code, created_at);

CREATE TABLE dbo.release_requests (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_release_requests PRIMARY KEY,
    reference NVARCHAR(40) NOT NULL,
    collateral_id BIGINT NOT NULL,
    requested_by_user_id BIGINT NOT NULL,
    decided_by_user_id BIGINT NULL,
    status_code NVARCHAR(20) NOT NULL CONSTRAINT DF_release_requests_status DEFAULT (N'EN_ATTENTE'),
    reason NVARCHAR(1500) NULL,
    certificate_file_id UNIQUEIDENTIFIER NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_release_requests_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    decided_at DATETIMEOFFSET(7) NULL,
    delivered_at DATETIMEOFFSET(7) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT UQ_release_requests_reference UNIQUE (reference),
    CONSTRAINT FK_release_requests_collateral FOREIGN KEY (collateral_id) REFERENCES dbo.collaterals(id),
    CONSTRAINT FK_release_requests_requester FOREIGN KEY (requested_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT FK_release_requests_decider FOREIGN KEY (decided_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT FK_release_requests_certificate FOREIGN KEY (certificate_file_id) REFERENCES dbo.stored_files(id),
    CONSTRAINT CK_release_requests_status CHECK (status_code IN (N'EN_ATTENTE',N'VALIDEE',N'REFUSEE',N'DELIVREE'))
);
CREATE UNIQUE INDEX UX_release_requests_active_collateral ON dbo.release_requests(collateral_id) WHERE status_code IN (N'EN_ATTENTE',N'VALIDEE');
CREATE INDEX IX_release_requests_status_created ON dbo.release_requests(status_code, created_at);

CREATE TABLE dbo.credit_insurances (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_credit_insurances PRIMARY KEY,
    reference NVARCHAR(40) NOT NULL,
    application_id BIGINT NOT NULL,
    credit_id BIGINT NULL,
    insurance_type NVARCHAR(50) NOT NULL,
    insured_capital DECIMAL(19,2) NOT NULL,
    premium_rate DECIMAL(9,6) NOT NULL,
    monthly_premium DECIMAL(19,2) NOT NULL,
    status_code NVARCHAR(20) NOT NULL,
    insurer_name NVARCHAR(200) NULL,
    consent_file_id UNIQUEIDENTIFIER NULL,
    effective_on DATE NULL,
    subscribed_at DATETIMEOFFSET(7) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT UQ_credit_insurances_reference UNIQUE (reference),
    CONSTRAINT FK_credit_insurances_application FOREIGN KEY (application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT FK_credit_insurances_credit_application FOREIGN KEY (credit_id, application_id) REFERENCES dbo.credits(id, application_id),
    CONSTRAINT FK_credit_insurances_consent FOREIGN KEY (consent_file_id) REFERENCES dbo.stored_files(id),
    CONSTRAINT CK_credit_insurances_values CHECK (insured_capital > 0 AND premium_rate >= 0 AND monthly_premium >= 0),
    CONSTRAINT CK_credit_insurances_status CHECK (status_code IN (N'PROPOSEE',N'SOUSCRITE',N'ACTIVE',N'RESILIEE')),
    CONSTRAINT CK_credit_insurances_active_has_credit CHECK (status_code NOT IN (N'ACTIVE') OR (credit_id IS NOT NULL AND effective_on IS NOT NULL))
);
CREATE INDEX IX_credit_insurances_application ON dbo.credit_insurances(application_id, status_code);
CREATE INDEX IX_credit_insurances_credit ON dbo.credit_insurances(credit_id) WHERE credit_id IS NOT NULL;
