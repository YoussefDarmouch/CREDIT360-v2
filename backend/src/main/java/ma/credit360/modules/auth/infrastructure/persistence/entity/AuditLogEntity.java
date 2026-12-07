package ma.credit360.modules.auth.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import java.util.UUID;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "audit_logs", schema = "dbo")
public class AuditLogEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "actor_user_id")
    private UserEntity actor;

    @Column(name = "action_code", nullable = false, length = 100)
    private String actionCode;

    @Column(name = "entity_type", nullable = false, length = 100)
    private String entityType;

    @Column(name = "entity_reference", length = 150)
    private String entityReference;

    @Column(name = "details_json", columnDefinition = "nvarchar(max)")
    private String detailsJson;

    @Column(name = "occurred_at", nullable = false)
    private OffsetDateTime occurredAt;

    @Column(name = "correlation_id", columnDefinition = "uniqueidentifier")
    private UUID correlationId;

    protected AuditLogEntity() { }
    public AuditLogEntity(UserEntity actor, String actionCode, String entityType,
                          String entityReference, String detailsJson, OffsetDateTime occurredAt, UUID correlationId) {
        this.actor = actor;
        this.actionCode = actionCode;
        this.entityType = entityType;
        this.entityReference = entityReference;
        this.detailsJson = detailsJson;
        this.occurredAt = occurredAt;
        this.correlationId = correlationId;
    }

    public Long getId() { return id; }
    public UserEntity getActor() { return actor; }
    public String getActionCode() { return actionCode; }
    public String getEntityType() { return entityType; }
    public String getEntityReference() { return entityReference; }
    public OffsetDateTime getOccurredAt() { return occurredAt; }
    public UUID getCorrelationId() { return correlationId; }
}
