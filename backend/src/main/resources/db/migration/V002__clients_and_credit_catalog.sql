CREATE TABLE dbo.clients (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_clients PRIMARY KEY,
    national_id NVARCHAR(40) NOT NULL,
    national_id_normalized AS UPPER(LTRIM(RTRIM(national_id))) PERSISTED,
    last_name NVARCHAR(120) NOT NULL,
    first_name NVARCHAR(120) NOT NULL,
    phone NVARCHAR(40) NOT NULL,
    email NVARCHAR(320) NULL,
    address NVARCHAR(1000) NOT NULL,
    profession NVARCHAR(160) NOT NULL,
    created_by_user_id BIGINT NOT NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_clients_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    updated_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_clients_updated_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT UQ_clients_national_id_normalized UNIQUE (national_id_normalized),
    CONSTRAINT FK_clients_created_by FOREIGN KEY (created_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_clients_required_text CHECK (
        LEN(LTRIM(RTRIM(national_id))) > 0 AND LEN(LTRIM(RTRIM(last_name))) > 0
        AND LEN(LTRIM(RTRIM(first_name))) > 0 AND LEN(LTRIM(RTRIM(phone))) > 0
    )
);
CREATE INDEX IX_clients_created_by ON dbo.clients(created_by_user_id, created_at DESC);

CREATE TABLE dbo.credit_products (
    product_code NVARCHAR(50) NOT NULL CONSTRAINT PK_credit_products PRIMARY KEY,
    label NVARCHAR(150) NOT NULL,
    family_code NVARCHAR(40) NOT NULL,
    annual_rate DECIMAL(9,6) NOT NULL,
    min_amount DECIMAL(19,2) NOT NULL,
    max_amount DECIMAL(19,2) NOT NULL,
    min_duration_months INT NOT NULL,
    max_duration_months INT NOT NULL,
    active BIT NOT NULL CONSTRAINT DF_credit_products_active DEFAULT (1),
    version INT NOT NULL CONSTRAINT DF_credit_products_version DEFAULT (1),
    changed_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_credit_products_changed_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT CK_credit_products_range CHECK (annual_rate >= 0 AND min_amount >= 0 AND max_amount >= min_amount
        AND min_duration_months > 0 AND max_duration_months >= min_duration_months AND version > 0)
);
CREATE INDEX IX_credit_products_active_family ON dbo.credit_products(active, family_code);

CREATE TABLE dbo.required_documents (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_required_documents PRIMARY KEY,
    product_code NVARCHAR(50) NOT NULL,
    label NVARCHAR(200) NOT NULL,
    required BIT NOT NULL,
    display_order INT NOT NULL,
    active BIT NOT NULL CONSTRAINT DF_required_documents_active DEFAULT (1),
    version INT NOT NULL CONSTRAINT DF_required_documents_version DEFAULT (1),
    CONSTRAINT FK_required_documents_product FOREIGN KEY (product_code) REFERENCES dbo.credit_products(product_code),
    CONSTRAINT UQ_required_documents_product_label_version UNIQUE (product_code, label, version),
    CONSTRAINT UQ_required_documents_id_product UNIQUE (id, product_code),
    CONSTRAINT CK_required_documents_order CHECK (display_order >= 0 AND version > 0)
);
CREATE INDEX IX_required_documents_product_active_order ON dbo.required_documents(product_code, active, display_order);
