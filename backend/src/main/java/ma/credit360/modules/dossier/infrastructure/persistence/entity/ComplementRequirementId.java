package ma.credit360.modules.dossier.infrastructure.persistence.entity;

import java.io.Serializable;
import java.util.Objects;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public class ComplementRequirementId implements Serializable {
    @Column(name = "complement_id") private Long complementId;
    @Column(name = "requirement_id") private Long requirementId;
    protected ComplementRequirementId() { }
    public ComplementRequirementId(Long complementId, Long requirementId) {
        this.complementId = complementId; this.requirementId = requirementId;
    }
    public Long getComplementId() { return complementId; }
    public Long getRequirementId() { return requirementId; }
    @Override public boolean equals(Object other) {
        return this == other || other instanceof ComplementRequirementId that
                && Objects.equals(complementId, that.complementId) && Objects.equals(requirementId, that.requirementId);
    }
    @Override public int hashCode() { return Objects.hash(complementId, requirementId); }
}
