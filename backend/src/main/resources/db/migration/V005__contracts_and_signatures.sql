CREATE TABLE dbo.application_documents (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_application_documents PRIMARY KEY,
    application_id BIGINT NOT NULL,
    file_id UNIQUEIDENTIFIER NOT NULL,
    document_type NVARCHAR(40) NOT NULL,
    revision_number INT NOT NULL,
    content_sha256 BINARY(32) NOT NULL,
    generated_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_application_documents_generated_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT UQ_application_documents_revision UNIQUE (application_id, document_type, revision_number),
    CONSTRAINT UQ_application_documents_id_application UNIQUE (id, application_id),
    CONSTRAINT FK_application_documents_application FOREIGN KEY (application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT FK_application_documents_file FOREIGN KEY (file_id) REFERENCES dbo.stored_files(id),
    CONSTRAINT CK_application_documents_revision CHECK (revision_number > 0),
    CONSTRAINT CK_application_documents_type CHECK (document_type IN (N'OFFRE_DE_PRET',N'CONTRAT',N'ATTESTATION',N'FICHE_SYNTHESE',N'MISE_EN_DEMEURE',N'MAINLEVEE',N'AUTRE'))
);

/* Only a one-way digest/HMAC of an OTP is persisted. Raw OTP values are never stored. */
CREATE TABLE dbo.signature_challenges (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_signature_challenges PRIMARY KEY,
    document_id BIGINT NOT NULL,
    signer_type NVARCHAR(20) NOT NULL,
    user_id BIGINT NULL,
    client_id BIGINT NULL,
    otp_digest BINARY(32) NOT NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_signature_challenges_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    expires_at DATETIMEOFFSET(7) NOT NULL,
    attempt_count INT NOT NULL CONSTRAINT DF_signature_challenges_attempts DEFAULT (0),
    consumed_at DATETIMEOFFSET(7) NULL,
    CONSTRAINT UQ_signature_challenges_id_document UNIQUE (id, document_id),
    CONSTRAINT UQ_signature_challenges_identity UNIQUE (id, document_id, signer_type, user_id, client_id),
    CONSTRAINT FK_signature_challenges_document FOREIGN KEY (document_id) REFERENCES dbo.application_documents(id),
    CONSTRAINT FK_signature_challenges_user FOREIGN KEY (user_id) REFERENCES dbo.users(id),
    CONSTRAINT FK_signature_challenges_client FOREIGN KEY (client_id) REFERENCES dbo.clients(id),
    CONSTRAINT CK_signature_challenges_signer CHECK (signer_type IN (N'CLIENT',N'CONSEILLER',N'RESPONSABLE')),
    CONSTRAINT CK_signature_challenges_identity CHECK ((user_id IS NOT NULL AND client_id IS NULL) OR (user_id IS NULL AND client_id IS NOT NULL)),
    CONSTRAINT CK_signature_challenges_expiry CHECK (expires_at > created_at AND attempt_count >= 0)
);
CREATE INDEX IX_signature_challenges_document ON dbo.signature_challenges(document_id, signer_type, expires_at);

CREATE TABLE dbo.digital_signatures (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_digital_signatures PRIMARY KEY,
    document_id BIGINT NOT NULL,
    challenge_id UNIQUEIDENTIFIER NOT NULL,
    signer_type NVARCHAR(20) NOT NULL,
    user_id BIGINT NULL,
    client_id BIGINT NULL,
    signed_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_digital_signatures_signed_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    document_sha256 BINARY(32) NOT NULL,
    CONSTRAINT UQ_digital_signatures_challenge UNIQUE (challenge_id),
    CONSTRAINT UQ_digital_signatures_document_signer UNIQUE (document_id, signer_type),
    CONSTRAINT FK_digital_signatures_document FOREIGN KEY (document_id) REFERENCES dbo.application_documents(id),
    CONSTRAINT FK_digital_signatures_challenge_identity FOREIGN KEY (challenge_id, document_id, signer_type, user_id, client_id) REFERENCES dbo.signature_challenges(id, document_id, signer_type, user_id, client_id),
    CONSTRAINT FK_digital_signatures_user FOREIGN KEY (user_id) REFERENCES dbo.users(id),
    CONSTRAINT FK_digital_signatures_client FOREIGN KEY (client_id) REFERENCES dbo.clients(id),
    CONSTRAINT CK_digital_signatures_identity CHECK ((user_id IS NOT NULL AND client_id IS NULL) OR (user_id IS NULL AND client_id IS NOT NULL)),
    CONSTRAINT CK_digital_signatures_signer CHECK (signer_type IN (N'CLIENT',N'CONSEILLER',N'RESPONSABLE'))
);

CREATE TABLE dbo.disbursement_operations (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_disbursement_operations PRIMARY KEY,
    application_id BIGINT NOT NULL,
    idempotency_key NVARCHAR(150) NOT NULL,
    request_sha256 BINARY(32) NOT NULL,
    status_code NVARCHAR(25) NOT NULL,
    external_reference NVARCHAR(150) NULL,
    execution_mode NVARCHAR(20) NOT NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_disbursement_operations_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    completed_at DATETIMEOFFSET(7) NULL,
    CONSTRAINT UQ_disbursement_operations_application UNIQUE (application_id),
    CONSTRAINT UQ_disbursement_operations_idempotency UNIQUE (idempotency_key),
    CONSTRAINT FK_disbursement_operations_application FOREIGN KEY (application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT CK_disbursement_operations_status CHECK (status_code IN (N'EN_ATTENTE',N'CONFIRMEE',N'ECHEC',N'A_RECONCILIER')),
    CONSTRAINT CK_disbursement_operations_mode CHECK (execution_mode IN (N'SIMULATION',N'EXTERNE'))
);
