-- Démonstration PFE uniquement. Ce dossier est exclu du profil prod.
-- Les conditions ne représentent pas des offres bancaires officielles.
DECLARE @Products TABLE (
    product_code NVARCHAR(50) NOT NULL PRIMARY KEY,
    label NVARCHAR(150) NOT NULL,
    family_code NVARCHAR(40) NOT NULL,
    annual_rate DECIMAL(9,6) NOT NULL,
    min_amount DECIMAL(19,2) NOT NULL,
    max_amount DECIMAL(19,2) NOT NULL,
    min_duration_months INT NOT NULL,
    max_duration_months INT NOT NULL
);

INSERT INTO @Products VALUES
(N'DEMO_IMMOBILIER', N'Crédit immobilier démo', N'IMMOBILIER', 4.500000, 100000.00, 5000000.00, 60, 300),
(N'DEMO_CONSO', N'Crédit consommation démo', N'CONSOMMATION', 6.000000, 5000.00, 200000.00, 6, 84),
(N'DEMO_AUTO', N'Crédit automobile démo', N'AUTO', 5.500000, 10000.00, 800000.00, 12, 84),
(N'DEMO_PRO', N'Crédit professionnel démo', N'PROFESSIONNEL', 7.000000, 10000.00, 2000000.00, 12, 120);

DECLARE @InsertedProducts TABLE (product_code NVARCHAR(50) NOT NULL PRIMARY KEY);

INSERT INTO dbo.credit_products
    (product_code, label, family_code, annual_rate, min_amount, max_amount,
     min_duration_months, max_duration_months, active, version)
OUTPUT inserted.product_code INTO @InsertedProducts(product_code)
SELECT p.product_code, p.label, p.family_code, p.annual_rate, p.min_amount, p.max_amount,
       p.min_duration_months, p.max_duration_months, 1, 1
FROM @Products p
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.credit_products existing WHERE existing.product_code = p.product_code
);

DECLARE @Documents TABLE (
    product_code NVARCHAR(50) NOT NULL,
    label NVARCHAR(200) NOT NULL,
    is_required BIT NOT NULL,
    display_order INT NOT NULL
);

INSERT INTO @Documents VALUES
(N'DEMO_IMMOBILIER', N'Pièce d’identité', 1, 0),
(N'DEMO_IMMOBILIER', N'Justificatif de revenus', 1, 1),
(N'DEMO_IMMOBILIER', N'Justificatif du bien financé', 1, 2),
(N'DEMO_IMMOBILIER', N'Compromis ou promesse de vente', 0, 3),
(N'DEMO_IMMOBILIER', N'Justificatif d’apport', 0, 4),
(N'DEMO_CONSO', N'Pièce d’identité', 1, 0),
(N'DEMO_CONSO', N'Justificatif de revenus', 1, 1),
(N'DEMO_CONSO', N'Relevés bancaires', 0, 2),
(N'DEMO_AUTO', N'Pièce d’identité', 1, 0),
(N'DEMO_AUTO', N'Justificatif de revenus', 1, 1),
(N'DEMO_AUTO', N'Devis ou facture du véhicule', 1, 2),
(N'DEMO_AUTO', N'Justificatif d’apport', 0, 3),
(N'DEMO_PRO', N'Pièce d’identité du représentant', 1, 0),
(N'DEMO_PRO', N'Justificatifs financiers de l’activité', 1, 1),
(N'DEMO_PRO', N'Description du financement', 1, 2),
(N'DEMO_PRO', N'Devis ou factures liés au projet', 0, 3);

-- Seed requirements only for products created by this migration. A rerun cannot
-- restore intentionally removed requirements or attach demo requirements to an existing product.
INSERT INTO dbo.required_documents
    (product_code, label, required, display_order, active, version)
SELECT d.product_code, d.label, d.is_required, d.display_order, 1, 1
FROM @Documents d
INNER JOIN @InsertedProducts p ON p.product_code = d.product_code;
