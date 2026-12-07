package ma.credit360.modules.dossier.infrastructure.persistence.entity;

import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.Column;

@Entity
@Table(name = "complement_requirements", schema = "dbo")
public class ComplementRequirementEntity {
    @EmbeddedId private ComplementRequirementId id;
    @Column(name = "application_id", nullable = false) private Long applicationId;
    protected ComplementRequirementEntity() { }
    public ComplementRequirementEntity(Long complementId, Long applicationId, Long requirementId) {
        this.id = new ComplementRequirementId(complementId, requirementId); this.applicationId = applicationId;
    }
    public ComplementRequirementId getId() { return id; }
    public Long getApplicationId() { return applicationId; }
}
