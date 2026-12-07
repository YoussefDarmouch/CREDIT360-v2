CREATE TABLE dbo.notifications (
    id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_notifications PRIMARY KEY,
    recipient_user_id BIGINT NOT NULL,
    application_id BIGINT NULL,
    title NVARCHAR(200) NOT NULL,
    message NVARCHAR(2000) NOT NULL,
    notification_type NVARCHAR(50) NOT NULL,
    read_at DATETIMEOFFSET(7) NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_notifications_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT FK_notifications_recipient FOREIGN KEY (recipient_user_id) REFERENCES dbo.users(id),
    CONSTRAINT FK_notifications_application FOREIGN KEY (application_id) REFERENCES dbo.credit_applications(id),
    CONSTRAINT CK_notifications_text CHECK (LEN(LTRIM(RTRIM(title))) > 0)
);
CREATE INDEX IX_notifications_recipient_unread_date ON dbo.notifications(recipient_user_id, read_at, created_at DESC);

CREATE TABLE dbo.outbox_messages (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_outbox_messages PRIMARY KEY,
    message_type NVARCHAR(100) NOT NULL,
    payload_json NVARCHAR(MAX) NOT NULL,
    status_code NVARCHAR(20) NOT NULL CONSTRAINT DF_outbox_messages_status DEFAULT (N'EN_ATTENTE'),
    attempt_count INT NOT NULL CONSTRAINT DF_outbox_messages_attempts DEFAULT (0),
    next_attempt_at DATETIMEOFFSET(7) NULL,
    correlation_id UNIQUEIDENTIFIER NULL,
    created_at DATETIMEOFFSET(7) NOT NULL CONSTRAINT DF_outbox_messages_created_at DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    processed_at DATETIMEOFFSET(7) NULL,
    CONSTRAINT CK_outbox_messages_status CHECK (status_code IN (N'EN_ATTENTE',N'EN_COURS',N'ENVOYE',N'ECHEC')),
    CONSTRAINT CK_outbox_messages_attempts CHECK (attempt_count >= 0)
);
CREATE INDEX IX_outbox_messages_pending ON dbo.outbox_messages(status_code, next_attempt_at, created_at);
