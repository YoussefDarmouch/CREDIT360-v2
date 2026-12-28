package ma.credit360.modules.dossier.infrastructure.persistence.entity;

import java.math.BigDecimal;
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
@Table(name = "credit_applications", schema = "dbo")
public class CreditApplicationEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(nullable = false)
    private Long id;
    @Column(nullable = false, length = 40) private String reference;
    @Column(name = "client_id", nullable = false) private Long clientId;
    @Column(name = "product_code", nullable = false, length = 50) private String productCode;
    @Column(name = "created_by_user_id", nullable = false) private Long createdByUserId;
    @Column(name = "assigned_analyst_user_id") private Long assignedAnalystUserId;
    @Column(name = "requested_amount", nullable = false, precision = 19, scale = 2) private BigDecimal requestedAmount;
    @Column(name = "duration_months", nullable = false) private int durationMonths;
    @Column(name = "monthly_income", nullable = false, precision = 19, scale = 2) private BigDecimal monthlyIncome;
    @Column(name = "monthly_charges", nullable = false, precision = 19, scale = 2) private BigDecimal monthlyCharges;
    @Column(name = "status_code", nullable = false, length = 40) private String statusCode;
    @Column(name = "product_label_snapshot", nullable = false, length = 150) private String productLabelSnapshot;
    @Column(name = "product_family_snapshot", nullable = false, length = 40) private String productFamilySnapshot;
    @Column(name = "annual_rate_snapshot", nullable = false, precision = 9, scale = 6) private BigDecimal annualRateSnapshot;
    @Column(name = "min_amount_snapshot", nullable = false, precision = 19, scale = 2) private BigDecimal minAmountSnapshot;
    @Column(name = "max_amount_snapshot", nullable = false, precision = 19, scale = 2) private BigDecimal maxAmountSnapshot;
    @Column(name = "min_duration_months_snapshot", nullable = false) private int minDurationMonthsSnapshot;
    @Column(name = "max_duration_months_snapshot", nullable = false) private int maxDurationMonthsSnapshot;
    @Column(name = "product_version_snapshot", nullable = false) private int productVersionSnapshot;
    @Column(name = "created_at", nullable = false) private OffsetDateTime createdAt;
    @Column(name = "updated_at", nullable = false) private OffsetDateTime updatedAt;
    @Version @Type(SqlServerRowVersionType.class) @Generated(event = {EventType.INSERT, EventType.UPDATE})
    @Column(name = "row_version", nullable = false, insertable = false, updatable = false, length = 8, columnDefinition = "rowversion")
    private byte[] rowVersion;

    protected CreditApplicationEntity() { }

    public CreditApplicationEntity(String reference, Long clientId, String productCode, Long creatorId,
            BigDecimal amount, int duration, BigDecimal income, BigDecimal charges, String label,
            String family, BigDecimal annualRate, BigDecimal minAmount, BigDecimal maxAmount,
            int minDuration, int maxDuration, int productVersion, OffsetDateTime now) {
        this.reference = reference; this.clientId = clientId; this.productCode = productCode;
        this.createdByUserId = creatorId; this.requestedAmount = amount; this.durationMonths = duration;
        this.monthlyIncome = income; this.monthlyCharges = charges; this.statusCode = "A_COMPLETER";
        this.productLabelSnapshot = label; this.productFamilySnapshot = family; this.annualRateSnapshot = annualRate;
        this.minAmountSnapshot = minAmount; this.maxAmountSnapshot = maxAmount;
        this.minDurationMonthsSnapshot = minDuration; this.maxDurationMonthsSnapshot = maxDuration;
        this.productVersionSnapshot = productVersion; this.createdAt = now; this.updatedAt = now;
    }

    public void updateFinancials(BigDecimal amount, int duration, BigDecimal income, BigDecimal charges, OffsetDateTime now) {
        this.requestedAmount = amount; this.durationMonths = duration; this.monthlyIncome = income;
        this.monthlyCharges = charges; this.updatedAt = now;
    }
    public void submit(OffsetDateTime now) { this.statusCode = "EN_ANALYSE"; this.updatedAt = now; }
    public void cancel(OffsetDateTime now) { this.statusCode = "ANNULE"; this.updatedAt = now; }
    public void assignAnalyst(Long analystUserId, OffsetDateTime now) {
        this.assignedAnalystUserId = analystUserId; this.statusCode = "EN_COURS"; this.updatedAt = now;
    }
    public void releaseToQueue(OffsetDateTime now) {
        this.assignedAnalystUserId = null; this.statusCode = "EN_ANALYSE"; this.updatedAt = now;
    }
    public void requestComplement(OffsetDateTime now) { this.statusCode = "COMPLEMENT_REQUIS"; this.updatedAt = now; }
    public void awaitDecision(OffsetDateTime now) { this.statusCode = "EN_ATTENTE_DECISION"; this.updatedAt = now; }
    public void decide(String status, OffsetDateTime now) { this.statusCode = status; this.updatedAt = now; }
    public void markSigned(OffsetDateTime now) { this.statusCode = "SIGNE"; this.updatedAt = now; }
    public void markImplemented(OffsetDateTime now) { this.statusCode = "MIS_EN_PLACE"; this.updatedAt = now; }
    public void touch(OffsetDateTime now) { this.updatedAt = now; }
    public Long getId() { return id; }
    public String getReference() { return reference; }
    public void assignReference(String reference) { this.reference = reference; }
    public Long getClientId() { return clientId; }
    public String getProductCode() { return productCode; }
    public Long getCreatedByUserId() { return createdByUserId; }
    public Long getAssignedAnalystUserId() { return assignedAnalystUserId; }
    public String getStatusCode() { return statusCode; }
    public BigDecimal getRequestedAmount() { return requestedAmount; }
    public int getDurationMonths() { return durationMonths; }
    public BigDecimal getMonthlyIncome() { return monthlyIncome; }
    public BigDecimal getMonthlyCharges() { return monthlyCharges; }
    public String getProductLabelSnapshot() { return productLabelSnapshot; }
    public String getProductFamilySnapshot() { return productFamilySnapshot; }
    public BigDecimal getAnnualRateSnapshot() { return annualRateSnapshot; }
    public BigDecimal getMinAmountSnapshot() { return minAmountSnapshot; }
    public BigDecimal getMaxAmountSnapshot() { return maxAmountSnapshot; }
    public int getMinDurationMonthsSnapshot() { return minDurationMonthsSnapshot; }
    public int getMaxDurationMonthsSnapshot() { return maxDurationMonthsSnapshot; }
    public int getProductVersionSnapshot() { return productVersionSnapshot; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public byte[] getRowVersion() { return rowVersion == null ? null : rowVersion.clone(); }
}
