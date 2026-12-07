package ma.credit360.modules.dossier.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.ZoneOffset;

@Entity
@Table(name = "notifications", schema = "dbo")
public class WorkflowNotificationEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "recipient_user_id", nullable = false) private Long recipientUserId;
    @Column(name = "application_id") private Long applicationId;
    @Column(nullable = false, length = 200) private String title;
    @Column(nullable = false, length = 2000) private String message;
    @Column(name = "notification_type", nullable = false, length = 50) private String notificationType;
    @Column(name = "read_at") private OffsetDateTime readAt;
    @Column(name = "created_at", nullable = false) private OffsetDateTime createdAt;
    protected WorkflowNotificationEntity() { }
    public WorkflowNotificationEntity(Long recipient, Long applicationId, String title, String message, String type, OffsetDateTime at) {
        this.recipientUserId = recipient; this.applicationId = applicationId; this.title = title;
        this.message = message; this.notificationType = type; this.createdAt = at;
    }
    public Long getId() { return id; }
    public Long getRecipientUserId() { return recipientUserId; }
    public Long getApplicationId() { return applicationId; }
    public String getTitle() { return title; }
    public String getMessage() { return message; }
    public String getNotificationType() { return notificationType; }
    public OffsetDateTime getReadAt() { return readAt; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void markRead() { if (readAt == null) readAt = OffsetDateTime.now(ZoneOffset.UTC); }
}
