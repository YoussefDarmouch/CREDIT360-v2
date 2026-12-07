/* Required for temporary passwords issued during administrative provisioning/reset. */
ALTER TABLE dbo.users
    ADD must_change_password BIT NOT NULL
        CONSTRAINT DF_users_must_change_password DEFAULT (0);
