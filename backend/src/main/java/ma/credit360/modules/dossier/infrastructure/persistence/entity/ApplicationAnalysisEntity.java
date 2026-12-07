package ma.credit360.modules.dossier.infrastructure.persistence.entity;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "application_analyses", schema = "dbo")
public class ApplicationAnalysisEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "application_id", nullable = false) private Long applicationId;
    @Column(name = "analyst_user_id", nullable = false) private Long analystUserId;
    @Column(name = "revision_number", nullable = false) private int revisionNumber;
    @Column(name = "debt_ratio", nullable = false, precision = 12, scale = 6) private BigDecimal debtRatio;
    @Column(name = "estimated_monthly_payment", nullable = false, precision = 19, scale = 2) private BigDecimal estimatedMonthlyPayment;
    @Column(name = "repayment_capacity", nullable = false, precision = 19, scale = 2) private BigDecimal repaymentCapacity;
    @Column(nullable = false) private boolean eligible;
    @Column(columnDefinition = "nvarchar(max)") private String observations;
    @Column(nullable = false) private boolean completed;
    @Column(name = "analyzed_at", nullable = false) private OffsetDateTime analyzedAt;

    protected ApplicationAnalysisEntity() { }

    public ApplicationAnalysisEntity(Long applicationId, Long analystUserId, int revisionNumber,
            BigDecimal debtRatio, BigDecimal estimatedMonthlyPayment, BigDecimal repaymentCapacity,
            boolean eligible, String observations, OffsetDateTime analyzedAt) {
        this.applicationId = applicationId;
        this.analystUserId = analystUserId;
        this.revisionNumber = revisionNumber;
        this.debtRatio = debtRatio;
        this.estimatedMonthlyPayment = estimatedMonthlyPayment;
        this.repaymentCapacity = repaymentCapacity;
        this.eligible = eligible;
        this.observations = observations;
        this.analyzedAt = analyzedAt;
    }

    public Long getId() { return id; }
    public void markCompleted() { this.completed = true; }
    public void invalidate() { this.completed = false; }
    public Long getApplicationId() { return applicationId; }
    public Long getAnalystUserId() { return analystUserId; }
    public int getRevisionNumber() { return revisionNumber; }
    public BigDecimal getDebtRatio() { return debtRatio; }
    public BigDecimal getEstimatedMonthlyPayment() { return estimatedMonthlyPayment; }
    public BigDecimal getRepaymentCapacity() { return repaymentCapacity; }
    public boolean isEligible() { return eligible; }
    public String getObservations() { return observations; }
    public boolean isCompleted() { return completed; }
    public OffsetDateTime getAnalyzedAt() { return analyzedAt; }
}
