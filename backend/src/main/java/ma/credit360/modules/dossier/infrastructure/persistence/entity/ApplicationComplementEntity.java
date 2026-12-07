package ma.credit360.modules.dossier.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import ma.credit360.common.persistence.SqlServerRowVersionType;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.Type;
import org.hibernate.generator.EventType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "application_complements", schema = "dbo")
public class ApplicationComplementEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "application_id", nullable = false) private Long applicationId;
    @Column(name = "requested_by_user_id", nullable = false) private Long requestedByUserId;
    @Column(nullable = false, length = 2000) private String reason;
    @Column(name = "status_code", nullable = false, length = 20) private String statusCode = "EN_ATTENTE";
    @Column(name = "response_text", length = 2000) private String responseText;
    @Column(name = "requested_at", nullable = false) private OffsetDateTime requestedAt;
    @Column(name = "responded_at") private OffsetDateTime respondedAt;
    @Column(name = "closed_at") private OffsetDateTime closedAt;
    @Version @Type(SqlServerRowVersionType.class) @Generated(event = {EventType.INSERT, EventType.UPDATE})
    @Column(name = "row_version", nullable = false, insertable = false, updatable = false, length = 8, columnDefinition = "rowversion")
    private byte[] rowVersion;

    protected ApplicationComplementEntity() { }
    public ApplicationComplementEntity(Long applicationId, Long actorId, String reason, OffsetDateTime at) {
        this.applicationId = applicationId; this.requestedByUserId = actorId; this.reason = reason; this.requestedAt = at;
    }
    public void respond(String response, OffsetDateTime at) { this.responseText = response; this.respondedAt = at; this.statusCode = "REPONDU"; }
    public void close(OffsetDateTime at) { this.closedAt = at; this.statusCode = "CLOTURE"; }
    public Long getId() { return id; }
    public Long getApplicationId() { return applicationId; }
    public Long getRequestedByUserId() { return requestedByUserId; }
    public String getReason() { return reason; }
    public String getStatusCode() { return statusCode; }
    public String getResponseText() { return responseText; }
    public OffsetDateTime getRequestedAt() { return requestedAt; }
    public OffsetDateTime getRespondedAt() { return respondedAt; }
    public byte[] getRowVersion() { return rowVersion == null ? null : rowVersion.clone(); }
}
