package ma.credit360.modules.dossier.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "application_requirements", schema = "dbo")
public class ApplicationRequirementEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "application_id", nullable = false) private Long applicationId;
    @Column(name = "product_code", nullable = false, length = 50) private String productCode;
    @Column(name = "required_document_id", nullable = false) private Long requiredDocumentId;
    @Column(name = "label_snapshot", nullable = false, length = 200) private String labelSnapshot;
    @Column(name = "required_snapshot", nullable = false) private boolean requiredSnapshot;
    @Column(name = "created_at", nullable = false) private OffsetDateTime createdAt;
    protected ApplicationRequirementEntity() { }
    public ApplicationRequirementEntity(Long appId, String productCode, Long documentId, String label, boolean required, OffsetDateTime at) {
        this.applicationId = appId; this.productCode = productCode; this.requiredDocumentId = documentId;
        this.labelSnapshot = label; this.requiredSnapshot = required; this.createdAt = at;
    }
    public Long getId() { return id; }
    public Long getApplicationId() { return applicationId; }
    public String getProductCode() { return productCode; }
    public Long getRequiredDocumentId() { return requiredDocumentId; }
    public String getLabelSnapshot() { return labelSnapshot; }
    public boolean isRequiredSnapshot() { return requiredSnapshot; }
}
