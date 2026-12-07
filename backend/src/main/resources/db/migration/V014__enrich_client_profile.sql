ALTER TABLE dbo.clients
    ADD birth_date DATE NULL,
        marital_status NVARCHAR(30) NULL,
        dependents_count INT NULL,
        city NVARCHAR(100) NULL,
        country NVARCHAR(100) NULL,
        employment_status NVARCHAR(40) NULL;
GO

-- A detailed profession is not applicable for every employment status.
-- Existing text values are preserved; only the nullability changes.
ALTER TABLE dbo.clients ALTER COLUMN profession NVARCHAR(160) NULL;
GO

ALTER TABLE dbo.clients ADD CONSTRAINT CK_clients_marital_status CHECK (
    marital_status IS NULL OR marital_status IN (N'CELIBATAIRE', N'MARIE', N'DIVORCE', N'VEUF')
);
GO

ALTER TABLE dbo.clients ADD CONSTRAINT CK_clients_dependents_count CHECK (
    dependents_count IS NULL OR dependents_count >= 0
);
GO

ALTER TABLE dbo.clients ADD CONSTRAINT CK_clients_employment_status CHECK (
    employment_status IS NULL OR employment_status IN (
        N'SALARIE', N'FONCTIONNAIRE', N'INDEPENDANT', N'COMMERCANT',
        N'PROFESSION_LIBERALE', N'RETRAITE', N'SANS_EMPLOI', N'AUTRE'
    )
);
GO

ALTER TABLE dbo.clients ADD CONSTRAINT CK_clients_profession_for_employment CHECK (
    employment_status IS NULL
    OR employment_status IN (N'RETRAITE', N'SANS_EMPLOI')
    OR (profession IS NOT NULL AND LEN(LTRIM(RTRIM(profession))) > 0)
);
