package ma.credit360.modules.admin.infrastructure.persistence.entity;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import ma.credit360.common.persistence.SqlServerRowVersionType;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.Type;
import org.hibernate.generator.EventType;
import org.hibernate.type.SqlTypes;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "financial_authorizations", schema = "dbo")
public class FinancialAuthorizationEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "role_code", nullable = false)
    private RoleEntity role;

    @Column(name = "min_amount", nullable = false, precision = 19, scale = 2)
    private BigDecimal minAmount;

    @Column(name = "max_amount", nullable = false, precision = 19, scale = 2)
    private BigDecimal maxAmount;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "currency_code", nullable = false, length = 3, columnDefinition = "char(3)")
    private String currencyCode;

    @Column(name = "can_validate", nullable = false)
    private boolean canValidate;

    @Column(name = "active", nullable = false)
    private boolean active;

    @Column(name = "effective_from", nullable = false)
    private OffsetDateTime effectiveFrom;

    @Column(name = "effective_to")
    private OffsetDateTime effectiveTo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "changed_by_user_id")
    private UserEntity changedBy;

    @Column(name = "change_reason", length = 500)
    private String changeReason;

    @Version
    @Type(SqlServerRowVersionType.class)
    @Generated(event = {EventType.INSERT, EventType.UPDATE})
    @Column(name = "row_version", nullable = false, insertable = false, updatable = false,
            length = 8, columnDefinition = "rowversion")
    private byte[] rowVersion;

    protected FinancialAuthorizationEntity() { }

    public FinancialAuthorizationEntity(RoleEntity role, BigDecimal minAmount, BigDecimal maxAmount,
            boolean canValidate, UserEntity changedBy, String reason, OffsetDateTime effectiveFrom) {
        this.role = role;
        this.minAmount = minAmount;
        this.maxAmount = maxAmount;
        this.currencyCode = "MAD";
        this.canValidate = canValidate;
        this.active = true;
        this.changedBy = changedBy;
        this.changeReason = reason;
        this.effectiveFrom = effectiveFrom;
    }

    public Long getId() { return id; }
    public RoleEntity getRole() { return role; }
    public BigDecimal getMinAmount() { return minAmount; }
    public BigDecimal getMaxAmount() { return maxAmount; }
    public String getCurrencyCode() { return currencyCode; }
    public boolean isCanValidate() { return canValidate; }
    public boolean isActive() { return active; }
    public OffsetDateTime getEffectiveFrom() { return effectiveFrom; }
    public OffsetDateTime getEffectiveTo() { return effectiveTo; }
    public String getChangeReason() { return changeReason; }
    public byte[] getRowVersion() { return rowVersion == null ? null : rowVersion.clone(); }

    public void close(OffsetDateTime at) {
        this.active = false;
        this.effectiveTo = at;
    }
}
