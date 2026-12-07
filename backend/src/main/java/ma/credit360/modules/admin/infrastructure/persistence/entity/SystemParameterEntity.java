package ma.credit360.modules.admin.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import ma.credit360.common.persistence.SqlServerRowVersionType;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.Type;
import org.hibernate.generator.EventType;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "system_parameters", schema = "dbo")
public class SystemParameterEntity {
    @Id
    @Column(name = "parameter_key", nullable = false, length = 150)
    private String parameterKey;

    @Column(name = "value_type", nullable = false, length = 20)
    private String valueType;

    @Column(name = "value_text", nullable = false, columnDefinition = "nvarchar(max)")
    private String valueText;

    @Column(name = "description", nullable = false, length = 500)
    private String description;

    @Column(name = "version", nullable = false)
    private int version;

    @Column(name = "active", nullable = false)
    private boolean active;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "changed_by_user_id")
    private UserEntity changedBy;

    @Column(name = "changed_at", nullable = false)
    private OffsetDateTime changedAt;

    @Version
    @Type(SqlServerRowVersionType.class)
    @Generated(event = {EventType.INSERT, EventType.UPDATE})
    @Column(name = "row_version", nullable = false, insertable = false, updatable = false,
            length = 8, columnDefinition = "rowversion")
    private byte[] rowVersion;

    protected SystemParameterEntity() { }

    public String getParameterKey() { return parameterKey; }
    public String getValueType() { return valueType; }
    public String getValueText() { return valueText; }
    public String getDescription() { return description; }
    public int getVersion() { return version; }
    public boolean isActive() { return active; }
    public OffsetDateTime getChangedAt() { return changedAt; }

    public void change(String valueText, UserEntity changedBy, OffsetDateTime changedAt) {
        this.valueText = valueText;
        this.changedBy = changedBy;
        this.changedAt = changedAt;
        this.version++;
    }
}
