package ma.credit360.modules.dossier.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import java.util.UUID;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "submitted_documents", schema = "dbo")
public class SubmittedDocumentEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "application_id", nullable = false) private Long applicationId;
    @Column(name = "requirement_id", nullable = false) private Long requirementId;
    @Column(name = "file_id", nullable = false) private UUID fileId;
    @Column(name = "uploaded_by_user_id", nullable = false) private Long uploadedByUserId;
    @Column(name = "uploaded_at", nullable = false) private OffsetDateTime uploadedAt;
    @Column(name = "removed_at") private OffsetDateTime removedAt;
    protected SubmittedDocumentEntity() { }
    public SubmittedDocumentEntity(Long appId, Long requirementId, UUID fileId, Long actorId, OffsetDateTime at) {
        this.applicationId = appId; this.requirementId = requirementId; this.fileId = fileId;
        this.uploadedByUserId = actorId; this.uploadedAt = at;
    }
    public void remove(OffsetDateTime at) { this.removedAt = at; }
    public Long getId() { return id; }
    public Long getApplicationId() { return applicationId; }
    public Long getRequirementId() { return requirementId; }
    public UUID getFileId() { return fileId; }
    public OffsetDateTime getUploadedAt() { return uploadedAt; }
    public OffsetDateTime getRemovedAt() { return removedAt; }
}
