package ma.credit360.modules.dossier.infrastructure.persistence.entity;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "application_decisions", schema = "dbo")
public class ApplicationDecisionEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "application_id", nullable = false) private Long applicationId;
    @Column(name = "application_creator_user_id", nullable = false) private Long applicationCreatorUserId;
    @Column(name = "analysis_id", nullable = false) private Long analysisId;
    @Column(name = "decided_by_user_id", nullable = false) private Long decidedByUserId;
    @Column(name = "decision_type", nullable = false, length = 30) private String decisionType;
    @Column(length = 2000) private String reason;
    @Column(name = "approved_amount", precision = 19, scale = 2) private BigDecimal approvedAmount;
    @Column(name = "approved_duration_months") private Integer approvedDurationMonths;
    @Column(name = "approved_annual_rate", precision = 9, scale = 6) private BigDecimal approvedAnnualRate;
    @Column(name = "authorization_snapshot_amount", nullable = false, precision = 19, scale = 2)
    private BigDecimal authorizationSnapshotAmount;
    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "currency_code", nullable = false, length = 3, columnDefinition = "char(3)") private String currencyCode = "MAD";
    @Column(name = "decided_at", nullable = false) private OffsetDateTime decidedAt;

    protected ApplicationDecisionEntity() { }
    public ApplicationDecisionEntity(Long applicationId, Long creatorId, Long analysisId, Long actorId,
            String type, String reason, BigDecimal approvedAmount, Integer approvedDurationMonths,
            BigDecimal approvedAnnualRate, BigDecimal authorizationAmount, OffsetDateTime at) {
        this.applicationId = applicationId; this.applicationCreatorUserId = creatorId; this.analysisId = analysisId;
        this.decidedByUserId = actorId; this.decisionType = type; this.reason = reason;
        this.approvedAmount = approvedAmount; this.approvedDurationMonths = approvedDurationMonths;
        this.approvedAnnualRate = approvedAnnualRate; this.authorizationSnapshotAmount = authorizationAmount;
        this.decidedAt = at;
    }
    public Long getId() { return id; }
    public Long getApplicationId() { return applicationId; }
    public Long getApplicationCreatorUserId() { return applicationCreatorUserId; }
    public Long getAnalysisId() { return analysisId; }
    public Long getDecidedByUserId() { return decidedByUserId; }
    public String getDecisionType() { return decisionType; }
    public String getReason() { return reason; }
    public BigDecimal getApprovedAmount() { return approvedAmount; }
    public Integer getApprovedDurationMonths() { return approvedDurationMonths; }
    public BigDecimal getApprovedAnnualRate() { return approvedAnnualRate; }
    public BigDecimal getAuthorizationSnapshotAmount() { return authorizationSnapshotAmount; }
    public String getCurrencyCode() { return currencyCode; }
    public OffsetDateTime getDecidedAt() { return decidedAt; }
}
