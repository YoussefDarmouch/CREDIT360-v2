/* PFE guarantee workflow. No product is made guarantee-mandatory by this migration. */
IF NOT EXISTS (SELECT 1 FROM dbo.permissions WHERE permission_code=N'UC-073')
    INSERT dbo.permissions(permission_code,domain_code,description) VALUES(N'UC-073',N'GARANTIE',N'Proposer ou modifier une garantie de dossier');
IF NOT EXISTS (SELECT 1 FROM dbo.permissions WHERE permission_code=N'UC-074')
    INSERT dbo.permissions(permission_code,domain_code,description) VALUES(N'UC-074',N'GARANTIE',N'Evaluer une garantie');
IF NOT EXISTS (SELECT 1 FROM dbo.permissions WHERE permission_code=N'UC-075')
    INSERT dbo.permissions(permission_code,domain_code,description) VALUES(N'UC-075',N'GARANTIE',N'Exiger une garantie dans une decision financiere');
IF NOT EXISTS (SELECT 1 FROM dbo.permissions WHERE permission_code=N'UC-076')
    INSERT dbo.permissions(permission_code,domain_code,description) VALUES(N'UC-076',N'GARANTIE',N'Confirmer la constitution documentaire d une garantie');
IF NOT EXISTS (SELECT 1 FROM dbo.permissions WHERE permission_code=N'UC-077')
    INSERT dbo.permissions(permission_code,domain_code,description) VALUES(N'UC-077',N'GARANTIE',N'Consulter les garanties et leur historique');
IF NOT EXISTS (SELECT 1 FROM dbo.permissions WHERE permission_code=N'UC-078')
    INSERT dbo.permissions(permission_code,domain_code,description) VALUES(N'UC-078',N'GARANTIE',N'Enregistrer le suivi externe de radiation');

INSERT dbo.role_permissions(role_code,permission_code)
SELECT v.role_code,v.permission_code FROM (VALUES
 (N'CONSEILLER',N'UC-073'),(N'CONSEILLER',N'UC-077'),
 (N'ANALYSTE',N'UC-074'),(N'ANALYSTE',N'UC-075'),(N'ANALYSTE',N'UC-077'),
 (N'RESPONSABLE',N'UC-074'),(N'RESPONSABLE',N'UC-075'),(N'RESPONSABLE',N'UC-076'),(N'RESPONSABLE',N'UC-077'),(N'RESPONSABLE',N'UC-078'),
 (N'ADMINISTRATEUR',N'UC-074'),(N'ADMINISTRATEUR',N'UC-075'),(N'ADMINISTRATEUR',N'UC-077'),(N'ADMINISTRATEUR',N'UC-078')
) v(role_code,permission_code)
WHERE NOT EXISTS(SELECT 1 FROM dbo.role_permissions rp WHERE rp.role_code=v.role_code AND rp.permission_code=v.permission_code);

CREATE TABLE dbo.application_guarantees (
 id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_application_guarantees PRIMARY KEY,
 application_id BIGINT NOT NULL,
 guarantee_type NVARCHAR(20) NOT NULL,
 designation NVARCHAR(1000) NOT NULL,
 status_code NVARCHAR(30) NOT NULL CONSTRAINT DF_application_guarantees_status DEFAULT(N'PROPOSEE'),
 proposed_by_user_id BIGINT NOT NULL,
 created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_application_guarantees_created DEFAULT(TODATETIMEOFFSET(SYSUTCDATETIME(),'+00:00')),
 updated_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_application_guarantees_updated DEFAULT(TODATETIMEOFFSET(SYSUTCDATETIME(),'+00:00')),
 row_version ROWVERSION NOT NULL,
 CONSTRAINT FK_application_guarantees_application FOREIGN KEY(application_id) REFERENCES dbo.credit_applications(id),
 CONSTRAINT FK_application_guarantees_proposer FOREIGN KEY(proposed_by_user_id) REFERENCES dbo.users(id),
 CONSTRAINT CK_application_guarantees_type CHECK(guarantee_type IN(N'HYPOTHEQUE',N'GAGE')),
 CONSTRAINT CK_application_guarantees_status CHECK(status_code IN(N'PROPOSEE',N'EVALUEE',N'CONSTITUEE',N'RATTACHEE_AU_CREDIT')),
 CONSTRAINT CK_application_guarantees_designation CHECK(LEN(LTRIM(RTRIM(designation)))>0)
);
CREATE INDEX IX_application_guarantees_application ON dbo.application_guarantees(application_id,status_code,created_at);

CREATE TABLE dbo.guarantee_assessments (
 id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_guarantee_assessments PRIMARY KEY,
 application_guarantee_id BIGINT NOT NULL,
 assessed_value DECIMAL(19,2) NOT NULL,
 currency_code CHAR(3) NOT NULL CONSTRAINT DF_guarantee_assessments_currency DEFAULT('MAD'),
 assessed_on DATE NOT NULL,
 observations NVARCHAR(2000) NULL,
 assessed_by_user_id BIGINT NOT NULL,
 evidence_file_id UNIQUEIDENTIFIER NOT NULL,
 created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_guarantee_assessments_created DEFAULT(TODATETIMEOFFSET(SYSUTCDATETIME(),'+00:00')),
 CONSTRAINT FK_guarantee_assessments_guarantee FOREIGN KEY(application_guarantee_id) REFERENCES dbo.application_guarantees(id),
 CONSTRAINT FK_guarantee_assessments_actor FOREIGN KEY(assessed_by_user_id) REFERENCES dbo.users(id),
 CONSTRAINT FK_guarantee_assessments_file FOREIGN KEY(evidence_file_id) REFERENCES dbo.stored_files(id),
 CONSTRAINT CK_guarantee_assessments_value CHECK(assessed_value>=0 AND currency_code='MAD')
);
CREATE INDEX IX_guarantee_assessments_history ON dbo.guarantee_assessments(application_guarantee_id,assessed_on DESC,id DESC);

CREATE TABLE dbo.guarantee_documents (
 id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_guarantee_documents PRIMARY KEY,
 application_guarantee_id BIGINT NOT NULL,
 file_id UNIQUEIDENTIFIER NOT NULL,
 document_type NVARCHAR(80) NOT NULL,
 uploaded_by_user_id BIGINT NOT NULL,
 uploaded_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_guarantee_documents_uploaded DEFAULT(TODATETIMEOFFSET(SYSUTCDATETIME(),'+00:00')),
 CONSTRAINT FK_guarantee_documents_guarantee FOREIGN KEY(application_guarantee_id) REFERENCES dbo.application_guarantees(id),
 CONSTRAINT FK_guarantee_documents_file FOREIGN KEY(file_id) REFERENCES dbo.stored_files(id),
 CONSTRAINT FK_guarantee_documents_actor FOREIGN KEY(uploaded_by_user_id) REFERENCES dbo.users(id),
 CONSTRAINT CK_guarantee_documents_type CHECK(LEN(LTRIM(RTRIM(document_type)))>0)
);
CREATE INDEX IX_guarantee_documents_guarantee ON dbo.guarantee_documents(application_guarantee_id,uploaded_at DESC);

CREATE TABLE dbo.decision_required_guarantees (
 decision_id BIGINT NOT NULL,
 application_guarantee_id BIGINT NOT NULL,
 secured_amount DECIMAL(19,2) NOT NULL,
 currency_code CHAR(3) NOT NULL CONSTRAINT DF_decision_required_guarantees_currency DEFAULT('MAD'),
 required_by_user_id BIGINT NOT NULL,
 created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_decision_required_guarantees_created DEFAULT(TODATETIMEOFFSET(SYSUTCDATETIME(),'+00:00')),
 CONSTRAINT PK_decision_required_guarantees PRIMARY KEY(decision_id,application_guarantee_id),
 CONSTRAINT FK_decision_required_guarantees_decision FOREIGN KEY(decision_id) REFERENCES dbo.application_decisions(id),
 CONSTRAINT FK_decision_required_guarantees_guarantee FOREIGN KEY(application_guarantee_id) REFERENCES dbo.application_guarantees(id),
 CONSTRAINT FK_decision_required_guarantees_actor FOREIGN KEY(required_by_user_id) REFERENCES dbo.users(id),
 CONSTRAINT CK_decision_required_guarantees_amount CHECK(secured_amount>0 AND currency_code='MAD')
);

CREATE TABLE dbo.guarantee_constitutions (
 application_guarantee_id BIGINT NOT NULL CONSTRAINT PK_guarantee_constitutions PRIMARY KEY,
 registration_reference NVARCHAR(150) NOT NULL,
 registered_on DATE NULL,
 proof_file_id UNIQUEIDENTIFIER NOT NULL,
 confirmed_by_user_id BIGINT NOT NULL,
 confirmed_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_guarantee_constitutions_confirmed DEFAULT(TODATETIMEOFFSET(SYSUTCDATETIME(),'+00:00')),
 CONSTRAINT FK_guarantee_constitutions_guarantee FOREIGN KEY(application_guarantee_id) REFERENCES dbo.application_guarantees(id),
 CONSTRAINT FK_guarantee_constitutions_file FOREIGN KEY(proof_file_id) REFERENCES dbo.stored_files(id),
 CONSTRAINT FK_guarantee_constitutions_actor FOREIGN KEY(confirmed_by_user_id) REFERENCES dbo.users(id),
 CONSTRAINT CK_guarantee_constitutions_reference CHECK(LEN(LTRIM(RTRIM(registration_reference)))>0)
);

CREATE TABLE dbo.guarantee_history (
 id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_guarantee_history PRIMARY KEY,
 application_guarantee_id BIGINT NOT NULL,
 actor_user_id BIGINT NULL,
 event_code NVARCHAR(60) NOT NULL,
 detail NVARCHAR(2000) NULL,
 occurred_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_guarantee_history_occurred DEFAULT(TODATETIMEOFFSET(SYSUTCDATETIME(),'+00:00')),
 CONSTRAINT FK_guarantee_history_guarantee FOREIGN KEY(application_guarantee_id) REFERENCES dbo.application_guarantees(id),
 CONSTRAINT FK_guarantee_history_actor FOREIGN KEY(actor_user_id) REFERENCES dbo.users(id)
);
CREATE INDEX IX_guarantee_history_guarantee ON dbo.guarantee_history(application_guarantee_id,occurred_at DESC,id DESC);

ALTER TABLE dbo.collaterals ADD
 application_guarantee_id BIGINT NULL,
 estimated_asset_value DECIMAL(19,2) NULL,
 secured_amount DECIMAL(19,2) NULL,
 registration_reference NVARCHAR(150) NULL,
 registered_on DATE NULL,
 constitution_proof_file_id UNIQUEIDENTIFIER NULL;
GO
ALTER TABLE dbo.collaterals ADD CONSTRAINT FK_collaterals_application_guarantee FOREIGN KEY(application_guarantee_id) REFERENCES dbo.application_guarantees(id);
ALTER TABLE dbo.collaterals ADD CONSTRAINT FK_collaterals_constitution_file FOREIGN KEY(constitution_proof_file_id) REFERENCES dbo.stored_files(id);
ALTER TABLE dbo.collaterals ADD CONSTRAINT CK_collaterals_guarantee_values CHECK((estimated_asset_value IS NULL OR estimated_asset_value>=0) AND (secured_amount IS NULL OR secured_amount>0));
CREATE UNIQUE INDEX UX_collaterals_application_guarantee ON dbo.collaterals(application_guarantee_id) WHERE application_guarantee_id IS NOT NULL;

ALTER TABLE dbo.release_requests ADD
 trigger_source NVARCHAR(20) NOT NULL CONSTRAINT DF_release_requests_trigger DEFAULT(N'MANUELLE'),
 radiation_status NVARCHAR(20) NOT NULL CONSTRAINT DF_release_requests_radiation DEFAULT(N'NON_RENSEIGNEE'),
 radiation_reference NVARCHAR(150) NULL,
 radiation_on DATE NULL,
 radiation_proof_file_id UNIQUEIDENTIFIER NULL;
GO
ALTER TABLE dbo.release_requests ADD CONSTRAINT CK_release_requests_trigger CHECK(trigger_source IN(N'MANUELLE',N'CLOTURE_SYSTEME'));
ALTER TABLE dbo.release_requests ADD CONSTRAINT CK_release_requests_radiation CHECK(radiation_status IN(N'NON_RENSEIGNEE',N'CONFIRMEE'));
ALTER TABLE dbo.release_requests ADD CONSTRAINT FK_release_requests_radiation_file FOREIGN KEY(radiation_proof_file_id) REFERENCES dbo.stored_files(id);
