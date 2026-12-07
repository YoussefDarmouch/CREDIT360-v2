/* Additive UC-010 support. Existing simulation rows retain NULL snapshots/association. */
ALTER TABLE dbo.credit_simulations ADD
    client_id BIGINT NULL,
    product_label_snapshot NVARCHAR(150) NULL;
GO

ALTER TABLE dbo.credit_simulations
    ADD CONSTRAINT FK_credit_simulations_client
        FOREIGN KEY (client_id) REFERENCES dbo.clients(id);
GO

CREATE INDEX IX_credit_simulations_client
    ON dbo.credit_simulations(client_id, created_at DESC)
    WHERE client_id IS NOT NULL;
GO

/* The value is configurable through the existing audited system-parameter API. Never overwrite a local value. */
IF NOT EXISTS (SELECT 1 FROM dbo.system_parameters WHERE parameter_key = N'MAX_DEBT_RATIO_PERCENT')
BEGIN
    INSERT dbo.system_parameters(parameter_key, value_type, value_text, description)
    VALUES (N'MAX_DEBT_RATIO_PERCENT', N'DECIMAL', N'45.000000',
            N'Taux d’endettement maximal inclusif pour les simulations de démonstration PFE, en pourcentage.');
END;
