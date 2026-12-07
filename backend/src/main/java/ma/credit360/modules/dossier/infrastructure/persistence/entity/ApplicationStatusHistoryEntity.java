package ma.credit360.modules.dossier.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "application_status_history", schema = "dbo")
public class ApplicationStatusHistoryEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "application_id", nullable = false) private Long applicationId;
    @Column(name = "actor_user_id") private Long actorUserId;
    @Column(name = "old_status", length = 40) private String oldStatus;
    @Column(name = "new_status", nullable = false, length = 40) private String newStatus;
    @Column(name = "action_code", nullable = false, length = 100) private String actionCode;
    @Column(name = "comment", length = 1000) private String comment;
    @Column(name = "occurred_at", nullable = false) private OffsetDateTime occurredAt;
    protected ApplicationStatusHistoryEntity() { }
    public ApplicationStatusHistoryEntity(Long appId, Long actorId, String oldStatus, String newStatus, String action, OffsetDateTime at) {
        this.applicationId = appId; this.actorUserId = actorId; this.oldStatus = oldStatus;
        this.newStatus = newStatus; this.actionCode = action; this.occurredAt = at;
    }
    public Long getId() { return id; }
    public Long getApplicationId() { return applicationId; }
    public Long getActorUserId() { return actorUserId; }
    public String getOldStatus() { return oldStatus; }
    public String getNewStatus() { return newStatus; }
    public String getActionCode() { return actionCode; }
    public String getComment() { return comment; }
    public OffsetDateTime getOccurredAt() { return occurredAt; }
}
