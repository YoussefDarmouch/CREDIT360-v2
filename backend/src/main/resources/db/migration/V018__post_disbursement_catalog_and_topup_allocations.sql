/* Additive Bloc 5 support. Existing financial and identity rows are untouched. */
CREATE TABLE dbo.credit_insurance_rate_catalog (
    insurance_type NVARCHAR(50) NOT NULL CONSTRAINT PK_credit_insurance_rate_catalog PRIMARY KEY,
    display_name NVARCHAR(120) NOT NULL,
    annual_premium_rate DECIMAL(9,6) NOT NULL,
    active BIT NOT NULL CONSTRAINT DF_credit_insurance_rate_catalog_active DEFAULT (1),
    changed_by_user_id BIGINT NOT NULL,
    changed_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_credit_insurance_rate_catalog_changed_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT FK_credit_insurance_rate_catalog_actor FOREIGN KEY (changed_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_credit_insurance_rate_catalog_values CHECK (LEN(LTRIM(RTRIM(insurance_type))) > 0 AND LEN(LTRIM(RTRIM(display_name))) > 0 AND annual_premium_rate >= 0)
);

ALTER TABLE dbo.top_up_requests
    ADD CONSTRAINT UQ_top_up_requests_id_credit UNIQUE (id, existing_credit_id);

CREATE TABLE dbo.top_up_settlement_allocations (
    top_up_request_id BIGINT NOT NULL,
    installment_id BIGINT NOT NULL,
    credit_id BIGINT NOT NULL,
    principal_amount DECIMAL(19,2) NOT NULL,
    interest_amount DECIMAL(19,2) NOT NULL,
    CONSTRAINT PK_top_up_settlement_allocations PRIMARY KEY (top_up_request_id, installment_id),
    CONSTRAINT FK_top_up_settlement_allocations_request_credit FOREIGN KEY (top_up_request_id, credit_id) REFERENCES dbo.top_up_requests(id, existing_credit_id),
    CONSTRAINT FK_top_up_settlement_allocations_installment_credit FOREIGN KEY (installment_id, credit_id) REFERENCES dbo.installments(id, credit_id),
    CONSTRAINT CK_top_up_settlement_allocations_amounts CHECK (principal_amount >= 0 AND interest_amount >= 0 AND principal_amount + interest_amount > 0)
);
CREATE INDEX IX_top_up_settlement_allocations_credit ON dbo.top_up_settlement_allocations(credit_id, installment_id);

IF NOT EXISTS (SELECT 1 FROM dbo.permissions WHERE permission_code=N'UC-070')
    INSERT dbo.permissions(permission_code,domain_code,description) VALUES(N'UC-070',N'ADMIN',N'Gérer les taux de démonstration des assurances');
IF NOT EXISTS (SELECT 1 FROM dbo.role_permissions WHERE role_code=N'ADMINISTRATEUR' AND permission_code=N'UC-070')
    INSERT dbo.role_permissions(role_code,permission_code) VALUES(N'ADMINISTRATEUR',N'UC-070');
