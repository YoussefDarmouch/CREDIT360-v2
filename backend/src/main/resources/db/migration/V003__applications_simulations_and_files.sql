CREATE TABLE dbo.credit_applications (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_credit_applications PRIMARY KEY,
    reference NVARCHAR(40) NOT NULL,
    client_id BIGINT NOT NULL,
    product_code NVARCHAR(50) NOT NULL,
    created_by_user_id BIGINT NOT NULL,
    assigned_analyst_user_id BIGINT NULL,
    requested_amount DECIMAL(19,2) NOT NULL,
    duration_months INT NOT NULL,
    monthly_income DECIMAL(19,2) NOT NULL,
    monthly_charges DECIMAL(19,2) NOT NULL,
    status_code NVARCHAR(40) NOT NULL CONSTRAINT DF_credit_applications_status DEFAULT (N'A_COMPLETER'),
    product_label_snapshot NVARCHAR(150) NOT NULL,
    product_family_snapshot NVARCHAR(40) NOT NULL,
    annual_rate_snapshot DECIMAL(9,6) NOT NULL,
    min_amount_snapshot DECIMAL(19,2) NOT NULL,
    max_amount_snapshot DECIMAL(19,2) NOT NULL,
    min_duration_months_snapshot INT NOT NULL,
    max_duration_months_snapshot INT NOT NULL,
    product_version_snapshot INT NOT NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_credit_applications_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    updated_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_credit_applications_updated_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT UQ_credit_applications_reference UNIQUE (reference),
    CONSTRAINT UQ_credit_applications_id_creator UNIQUE (id, created_by_user_id),
    CONSTRAINT UQ_credit_applications_id_product UNIQUE (id, product_code),
    CONSTRAINT FK_credit_applications_client FOREIGN KEY (client_id) REFERENCES dbo.clients(id),
    CONSTRAINT FK_credit_applications_product FOREIGN KEY (product_code) REFERENCES dbo.credit_products(product_code),
    CONSTRAINT FK_credit_applications_creator FOREIGN KEY (created_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT FK_credit_applications_analyst FOREIGN KEY (assigned_analyst_user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_credit_applications_financial CHECK (requested_amount > 0 AND duration_months > 0 AND monthly_income > 0 AND monthly_charges >= 0),
    CONSTRAINT CK_credit_applications_status CHECK (status_code IN (N'A_COMPLETER',N'EN_ANALYSE',N'EN_COURS',N'COMPLEMENT_REQUIS',N'ACCEPTE',N'REFUSE',N'SIGNE',N'MIS_EN_PLACE',N'SOLDE',N'ANNULE')),
    CONSTRAINT CK_credit_applications_snapshot CHECK (annual_rate_snapshot >= 0 AND min_amount_snapshot >= 0
        AND max_amount_snapshot >= min_amount_snapshot AND min_duration_months_snapshot > 0
        AND max_duration_months_snapshot >= min_duration_months_snapshot AND product_version_snapshot > 0)
);
CREATE INDEX IX_credit_applications_creator_status ON dbo.credit_applications(created_by_user_id, status_code, created_at DESC);
CREATE INDEX IX_credit_applications_analyst_status ON dbo.credit_applications(assigned_analyst_user_id, status_code, created_at);
CREATE INDEX IX_credit_applications_client_created ON dbo.credit_applications(client_id, created_at DESC);

CREATE TABLE dbo.application_requirements (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_application_requirements PRIMARY KEY,
    application_id BIGINT NOT NULL,
    product_code NVARCHAR(50) NOT NULL,
    required_document_id BIGINT NOT NULL,
    label_snapshot NVARCHAR(200) NOT NULL,
    required_snapshot BIT NOT NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_application_requirements_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT UQ_application_requirements_application_doc UNIQUE (application_id, required_document_id),
    CONSTRAINT UQ_application_requirements_id_application UNIQUE (id, application_id),
    CONSTRAINT FK_application_requirements_application_product FOREIGN KEY (application_id, product_code) REFERENCES dbo.credit_applications(id, product_code),
    CONSTRAINT FK_application_requirements_document_product FOREIGN KEY (required_document_id, product_code) REFERENCES dbo.required_documents(id, product_code),
    CONSTRAINT FK_application_requirements_application FOREIGN KEY (application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT FK_application_requirements_required_doc FOREIGN KEY (required_document_id) REFERENCES dbo.required_documents(id)
);

CREATE TABLE dbo.credit_simulations (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_credit_simulations PRIMARY KEY,
    application_id BIGINT NULL,
    user_id BIGINT NOT NULL,
    product_code NVARCHAR(50) NOT NULL,
    principal_amount DECIMAL(19,2) NOT NULL,
    duration_months INT NOT NULL,
    annual_rate DECIMAL(9,6) NOT NULL,
    monthly_income DECIMAL(19,2) NOT NULL,
    monthly_charges DECIMAL(19,2) NOT NULL,
    monthly_payment DECIMAL(19,2) NOT NULL,
    debt_ratio DECIMAL(12,6) NOT NULL,
    total_cost DECIMAL(19,2) NOT NULL,
    interest_cost DECIMAL(19,2) NOT NULL,
    eligible BIT NOT NULL,
    ineligibility_reason NVARCHAR(500) NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_credit_simulations_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT FK_credit_simulations_application FOREIGN KEY (application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT FK_credit_simulations_user FOREIGN KEY (user_id) REFERENCES dbo.users(id),
    CONSTRAINT FK_credit_simulations_product FOREIGN KEY (product_code) REFERENCES dbo.credit_products(product_code),
    CONSTRAINT CK_credit_simulations_values CHECK (principal_amount > 0 AND duration_months > 0 AND annual_rate >= 0
        AND monthly_income > 0 AND monthly_charges >= 0 AND monthly_payment >= 0 AND debt_ratio >= 0 AND total_cost >= 0 AND interest_cost >= 0)
);
CREATE INDEX IX_credit_simulations_application ON dbo.credit_simulations(application_id, created_at DESC);
CREATE INDEX IX_credit_simulations_user ON dbo.credit_simulations(user_id, created_at DESC);

CREATE TABLE dbo.stored_files (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_stored_files PRIMARY KEY,
    storage_key NVARCHAR(400) NOT NULL,
    original_name NVARCHAR(255) NOT NULL,
    media_type NVARCHAR(120) NOT NULL,
    size_bytes BIGINT NOT NULL,
    sha256 BINARY(32) NOT NULL,
    scan_status NVARCHAR(20) NOT NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_stored_files_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT UQ_stored_files_storage_key UNIQUE (storage_key),
    CONSTRAINT CK_stored_files_size CHECK (size_bytes > 0),
    CONSTRAINT CK_stored_files_scan CHECK (scan_status IN (N'QUARANTINE',N'READY',N'REJECTED'))
);
CREATE INDEX IX_stored_files_sha256 ON dbo.stored_files(sha256);

CREATE TABLE dbo.submitted_documents (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_submitted_documents PRIMARY KEY,
    application_id BIGINT NOT NULL,
    requirement_id BIGINT NOT NULL,
    file_id UNIQUEIDENTIFIER NOT NULL,
    uploaded_by_user_id BIGINT NOT NULL,
    uploaded_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_submitted_documents_uploaded_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    removed_at DATETIMEOFFSET(7) NULL,
    CONSTRAINT FK_submitted_documents_application FOREIGN KEY (application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT FK_submitted_documents_requirement_application FOREIGN KEY (requirement_id, application_id) REFERENCES dbo.application_requirements(id, application_id),
    CONSTRAINT FK_submitted_documents_file FOREIGN KEY (file_id) REFERENCES dbo.stored_files(id),
    CONSTRAINT FK_submitted_documents_uploader FOREIGN KEY (uploaded_by_user_id) REFERENCES dbo.users(id)
);
CREATE UNIQUE INDEX UX_submitted_documents_active_requirement ON dbo.submitted_documents(application_id, requirement_id) WHERE removed_at IS NULL;
CREATE INDEX IX_submitted_documents_application ON dbo.submitted_documents(application_id, uploaded_at DESC);
