/* D-03 arbitration: EN_ATTENTE_DECISION is approved for analysis completion and
   validation/refusal/escalation. AJOURNE and its resume workflow remain deferred. */
ALTER TABLE dbo.credit_applications DROP CONSTRAINT CK_credit_applications_status;
GO
ALTER TABLE dbo.credit_applications WITH CHECK ADD CONSTRAINT CK_credit_applications_status CHECK
    (status_code IN (N'A_COMPLETER',N'EN_ANALYSE',N'EN_COURS',N'COMPLEMENT_REQUIS',
     N'EN_ATTENTE_DECISION',N'ACCEPTE',N'REFUSE',N'SIGNE',N'MIS_EN_PLACE',N'SOLDE',N'ANNULE'));
GO
ALTER TABLE dbo.credit_applications CHECK CONSTRAINT CK_credit_applications_status;
GO
UPDATE dbo.permissions SET active=0 WHERE permission_code IN (N'UC-031',N'UC-032');
GO
