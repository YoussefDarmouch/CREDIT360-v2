CREATE TABLE dbo.credits (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_credits PRIMARY KEY,
    reference NVARCHAR(40) NOT NULL,
    application_id BIGINT NOT NULL,
    principal_amount DECIMAL(19,2) NOT NULL,
    annual_rate DECIMAL(9,6) NOT NULL,
    duration_months INT NOT NULL,
    monthly_payment DECIMAL(19,2) NOT NULL,
    outstanding_principal DECIMAL(19,2) NOT NULL,
    currency_code CHAR(3) NOT NULL CONSTRAINT DF_credits_currency DEFAULT ('MAD'),
    disbursed_on DATE NOT NULL,
    status_code NVARCHAR(20) NOT NULL CONSTRAINT DF_credits_status DEFAULT (N'ACTIF'),
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_credits_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT UQ_credits_reference UNIQUE (reference),
    CONSTRAINT UQ_credits_application UNIQUE (application_id),
    CONSTRAINT UQ_credits_id_application UNIQUE (id, application_id),
    CONSTRAINT FK_credits_application FOREIGN KEY (application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT CK_credits_financial CHECK (principal_amount > 0 AND annual_rate >= 0 AND duration_months > 0
        AND monthly_payment >= 0 AND outstanding_principal >= 0 AND outstanding_principal <= principal_amount AND currency_code = 'MAD'),
    CONSTRAINT CK_credits_status CHECK (status_code IN (N'ACTIF',N'SOLDE'))
);

CREATE TABLE dbo.installments (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_installments PRIMARY KEY,
    credit_id BIGINT NOT NULL,
    installment_number INT NOT NULL,
    due_date DATE NOT NULL,
    principal_due DECIMAL(19,2) NOT NULL,
    interest_due DECIMAL(19,2) NOT NULL,
    status_code NVARCHAR(20) NOT NULL CONSTRAINT DF_installments_status DEFAULT (N'A_PAYER'),
    CONSTRAINT UQ_installments_credit_number UNIQUE (credit_id, installment_number),
    CONSTRAINT UQ_installments_id_credit UNIQUE (id, credit_id),
    CONSTRAINT FK_installments_credit FOREIGN KEY (credit_id) REFERENCES dbo.credits(id),
    CONSTRAINT CK_installments_values CHECK (installment_number > 0 AND principal_due >= 0 AND interest_due >= 0),
    CONSTRAINT CK_installments_status CHECK (status_code IN (N'A_PAYER',N'PARTIELLEMENT_PAYEE',N'PAYEE'))
);
CREATE INDEX IX_installments_due_status ON dbo.installments(due_date, status_code) INCLUDE (credit_id, principal_due, interest_due);

CREATE TABLE dbo.repayments (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_repayments PRIMARY KEY,
    credit_id BIGINT NOT NULL,
    payment_reference NVARCHAR(120) NOT NULL,
    amount DECIMAL(19,2) NOT NULL,
    paid_at DATETIMEOFFSET(7) NOT NULL,
    payment_mode NVARCHAR(40) NOT NULL,
    recorded_by_user_id BIGINT NOT NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_repayments_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT UQ_repayments_reference UNIQUE (payment_reference),
    CONSTRAINT UQ_repayments_id_credit UNIQUE (id, credit_id),
    CONSTRAINT FK_repayments_credit FOREIGN KEY (credit_id) REFERENCES dbo.credits(id),
    CONSTRAINT FK_repayments_actor FOREIGN KEY (recorded_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_repayments_amount CHECK (amount > 0)
);
CREATE INDEX IX_repayments_credit_date ON dbo.repayments(credit_id, paid_at DESC);

CREATE TABLE dbo.repayment_allocations (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_repayment_allocations PRIMARY KEY,
    repayment_id BIGINT NOT NULL,
    installment_id BIGINT NOT NULL,
    credit_id BIGINT NOT NULL,
    principal_amount DECIMAL(19,2) NOT NULL,
    interest_amount DECIMAL(19,2) NOT NULL,
    CONSTRAINT UQ_repayment_allocations_repayment_installment UNIQUE (repayment_id, installment_id),
    CONSTRAINT FK_repayment_allocations_repayment_credit FOREIGN KEY (repayment_id, credit_id) REFERENCES dbo.repayments(id, credit_id),
    CONSTRAINT FK_repayment_allocations_installment_credit FOREIGN KEY (installment_id, credit_id) REFERENCES dbo.installments(id, credit_id),
    CONSTRAINT FK_repayment_allocations_credit FOREIGN KEY (credit_id) REFERENCES dbo.credits(id),
    CONSTRAINT CK_repayment_allocations_values CHECK (principal_amount >= 0 AND interest_amount >= 0 AND (principal_amount + interest_amount) > 0)
);
CREATE INDEX IX_repayment_allocations_installment ON dbo.repayment_allocations(installment_id);
