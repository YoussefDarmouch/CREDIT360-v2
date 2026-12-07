CREATE TABLE dbo.credit_insurance_rate_history (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_credit_insurance_rate_history PRIMARY KEY,
    insurance_type NVARCHAR(50) NOT NULL,
    display_name NVARCHAR(120) NOT NULL,
    annual_premium_rate DECIMAL(9,6) NOT NULL,
    active BIT NOT NULL,
    changed_by_user_id BIGINT NOT NULL,
    changed_at DATETIMEOFFSET(7) NOT NULL,
    source_row_version BINARY(8) NOT NULL,
    CONSTRAINT FK_credit_insurance_rate_history_actor FOREIGN KEY (changed_by_user_id) REFERENCES dbo.users(id),
    CONSTRAINT CK_credit_insurance_rate_history_rate CHECK (annual_premium_rate >= 0)
);
CREATE INDEX IX_credit_insurance_rate_history_type_time ON dbo.credit_insurance_rate_history(insurance_type, changed_at DESC, id DESC);
GO

CREATE TRIGGER dbo.TR_credit_insurance_rate_catalog_history
ON dbo.credit_insurance_rate_catalog
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT dbo.credit_insurance_rate_history(insurance_type,display_name,annual_premium_rate,active,changed_by_user_id,changed_at,source_row_version)
    SELECT insurance_type,display_name,annual_premium_rate,active,changed_by_user_id,changed_at,row_version FROM inserted;
END;
GO

CREATE TRIGGER dbo.TR_credit_insurance_rate_history_append_only
ON dbo.credit_insurance_rate_history
INSTEAD OF UPDATE, DELETE
AS
BEGIN
    THROW 51000, 'Insurance rate history is append-only.', 1;
END;
GO
