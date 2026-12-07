package ma.credit360.modules.admin.infrastructure.persistence.entity;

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

@Entity
@Table(name = "required_documents", schema = "dbo")
public class RequiredDocumentEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_code", nullable = false, length = 50)
    private String productCode;

    @Column(name = "label", nullable = false, length = 200)
    private String label;

    @Column(name = "required", nullable = false)
    private boolean required;

    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    @Column(name = "active", nullable = false)
    private boolean active;

    @Column(name = "version", nullable = false)
    private int version;

    protected RequiredDocumentEntity() { }

    public RequiredDocumentEntity(String productCode, String label, boolean required, int displayOrder) {
        this(productCode, label, required, displayOrder, true);
    }

    public RequiredDocumentEntity(String productCode, String label, boolean required, int displayOrder, boolean active) {
        this.productCode = productCode;
        this.label = label;
        this.required = required;
        this.displayOrder = displayOrder;
        this.active = active;
        this.version = 1;
    }

    public Long getId() { return id; }
    public String getProductCode() { return productCode; }
    public String getLabel() { return label; }
    public boolean isRequired() { return required; }
    public int getDisplayOrder() { return displayOrder; }
    public boolean isActive() { return active; }
    public int getVersion() { return version; }

    public void update(String label, boolean required, int displayOrder, boolean active) {
        this.label = label;
        this.required = required;
        this.displayOrder = displayOrder;
        this.active = active;
        this.version++;
    }
}
