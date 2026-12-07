package ma.credit360.modules.auth.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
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
import ma.credit360.common.persistence.SqlServerRowVersionType;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.Type;
import org.hibernate.generator.EventType;

@Entity
@Table(name = "user_permissions", schema = "dbo")
public class UserPermissionEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "permission_code", nullable = false)
    private PermissionEntity permission;
    @Column(name = "effect", nullable = false, length = 8)
    private String effect;
    @Column(name = "created_by", nullable = false)
    private Long createdBy;
    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;
    @Version @Type(SqlServerRowVersionType.class) @Generated(event = {EventType.INSERT, EventType.UPDATE})
    @Column(name = "row_version", nullable = false, insertable = false, updatable = false,
            length = 8, columnDefinition = "rowversion")
    private byte[] rowVersion;

    protected UserPermissionEntity() { }
    public UserPermissionEntity(UserEntity user, PermissionEntity permission, Long createdBy) {
        this.user = user;
        this.permission = permission;
        this.effect = "DENY";
        this.createdBy = createdBy;
        this.createdAt = OffsetDateTime.now(ZoneOffset.UTC);
        this.updatedAt = this.createdAt;
    }
    public Long getId() { return id; }
    public PermissionEntity getPermission() { return permission; }
    public String getEffect() { return effect; }
    public Long getCreatedBy() { return createdBy; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public byte[] getRowVersion() { return rowVersion == null ? null : rowVersion.clone(); }
}
