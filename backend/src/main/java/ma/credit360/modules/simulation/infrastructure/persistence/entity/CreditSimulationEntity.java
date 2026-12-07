package ma.credit360.modules.simulation.infrastructure.persistence.entity;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "credit_simulations", schema = "dbo")
public class CreditSimulationEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @Column(name = "application_id") private Long applicationId;
    @Column(name = "client_id") private Long clientId;
    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(name = "product_code", nullable = false, length = 50) private String productCode;
    @Column(name = "product_label_snapshot", length = 150) private String productLabelSnapshot;
    @Column(name = "principal_amount", nullable = false, precision = 19, scale = 2) private BigDecimal principalAmount;
    @Column(name = "duration_months", nullable = false) private int durationMonths;
    @Column(name = "annual_rate", nullable = false, precision = 9, scale = 6) private BigDecimal annualRate;
    @Column(name = "monthly_income", nullable = false, precision = 19, scale = 2) private BigDecimal monthlyIncome;
    @Column(name = "monthly_charges", nullable = false, precision = 19, scale = 2) private BigDecimal monthlyCharges;
    @Column(name = "monthly_payment", nullable = false, precision = 19, scale = 2) private BigDecimal monthlyPayment;
    @Column(name = "debt_ratio", nullable = false, precision = 12, scale = 6) private BigDecimal debtRatio;
    @Column(name = "total_cost", nullable = false, precision = 19, scale = 2) private BigDecimal totalCost;
    @Column(name = "interest_cost", nullable = false, precision = 19, scale = 2) private BigDecimal interestCost;
    @Column(name = "eligible", nullable = false) private boolean eligible;
    @Column(name = "ineligibility_reason", length = 500) private String ineligibilityReason;
    @Column(name = "created_at", nullable = false) private OffsetDateTime createdAt;

    protected CreditSimulationEntity() { }

    public CreditSimulationEntity(Long clientId, Long userId, String productCode, String productLabelSnapshot,
            BigDecimal principalAmount, int durationMonths, BigDecimal annualRate, BigDecimal monthlyIncome,
            BigDecimal monthlyCharges, BigDecimal monthlyPayment, BigDecimal debtRatio, BigDecimal totalCost,
            BigDecimal interestCost, boolean eligible, String ineligibilityReason, OffsetDateTime createdAt) {
        this.clientId = clientId;
        this.userId = userId;
        this.productCode = productCode;
        this.productLabelSnapshot = productLabelSnapshot;
        this.principalAmount = principalAmount;
        this.durationMonths = durationMonths;
        this.annualRate = annualRate;
        this.monthlyIncome = monthlyIncome;
        this.monthlyCharges = monthlyCharges;
        this.monthlyPayment = monthlyPayment;
        this.debtRatio = debtRatio;
        this.totalCost = totalCost;
        this.interestCost = interestCost;
        this.eligible = eligible;
        this.ineligibilityReason = ineligibilityReason;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getApplicationId() { return applicationId; }
    public void attachToApplication(Long id) { this.applicationId = id; }
    public void detachFromApplication() { this.applicationId = null; }
    public Long getClientId() { return clientId; }
    public Long getUserId() { return userId; }
    public String getProductCode() { return productCode; }
    public String getProductLabelSnapshot() { return productLabelSnapshot; }
    public BigDecimal getPrincipalAmount() { return principalAmount; }
    public int getDurationMonths() { return durationMonths; }
    public BigDecimal getAnnualRate() { return annualRate; }
    public BigDecimal getMonthlyIncome() { return monthlyIncome; }
    public BigDecimal getMonthlyCharges() { return monthlyCharges; }
    public BigDecimal getMonthlyPayment() { return monthlyPayment; }
    public BigDecimal getDebtRatio() { return debtRatio; }
    public BigDecimal getTotalCost() { return totalCost; }
    public BigDecimal getInterestCost() { return interestCost; }
    public boolean isEligible() { return eligible; }
    public String getIneligibilityReason() { return ineligibilityReason; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
