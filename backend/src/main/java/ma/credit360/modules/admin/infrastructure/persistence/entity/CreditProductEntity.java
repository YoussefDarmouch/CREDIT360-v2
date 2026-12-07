package ma.credit360.modules.admin.infrastructure.persistence.entity;

import java.math.BigDecimal;
import ma.credit360.common.persistence.SqlServerRowVersionType;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.Type;
import org.hibernate.generator.EventType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "credit_products", schema = "dbo")
public class CreditProductEntity {
    @Id
    @Column(name = "product_code", nullable = false, length = 50)
    private String productCode;

    @Column(name = "label", nullable = false, length = 150)
    private String label;

    @Column(name = "family_code", nullable = false, length = 40)
    private String familyCode;

    @Column(name = "annual_rate", nullable = false, precision = 9, scale = 6)
    private BigDecimal annualRate;

    @Column(name = "min_amount", nullable = false, precision = 19, scale = 2)
    private BigDecimal minAmount;

    @Column(name = "max_amount", nullable = false, precision = 19, scale = 2)
    private BigDecimal maxAmount;

    @Column(name = "min_duration_months", nullable = false)
    private int minDurationMonths;

    @Column(name = "max_duration_months", nullable = false)
    private int maxDurationMonths;

    @Column(name = "active", nullable = false)
    private boolean active;

    @Column(name = "version", nullable = false)
    private int version;

    @Column(name = "changed_at", nullable = false)
    private java.time.OffsetDateTime changedAt;

    @Version
    @Type(SqlServerRowVersionType.class)
    @Generated(event = {EventType.INSERT, EventType.UPDATE})
    @Column(name = "row_version", nullable = false, insertable = false, updatable = false,
            length = 8, columnDefinition = "rowversion")
    private byte[] rowVersion;

    protected CreditProductEntity() { }

    public String getProductCode() { return productCode; }
    public String getLabel() { return label; }
    public String getFamilyCode() { return familyCode; }
    public BigDecimal getAnnualRate() { return annualRate; }
    public BigDecimal getMinAmount() { return minAmount; }
    public BigDecimal getMaxAmount() { return maxAmount; }
    public int getMinDurationMonths() { return minDurationMonths; }
    public int getMaxDurationMonths() { return maxDurationMonths; }
    public boolean isActive() { return active; }
    public int getVersion() { return version; }
    public java.time.OffsetDateTime getChangedAt() { return changedAt; }

    public void update(String label, String familyCode, BigDecimal annualRate,
            BigDecimal minAmount, BigDecimal maxAmount, int minDurationMonths,
            int maxDurationMonths, boolean active, java.time.OffsetDateTime changedAt) {
        this.label = label;
        this.familyCode = familyCode;
        this.annualRate = annualRate;
        this.minAmount = minAmount;
        this.maxAmount = maxAmount;
        this.minDurationMonths = minDurationMonths;
        this.maxDurationMonths = maxDurationMonths;
        this.active = active;
        this.version++;
        this.changedAt = changedAt;
    }
}
