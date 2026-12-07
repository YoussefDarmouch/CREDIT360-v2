package ma.credit360.modules.auth.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;

@Entity
@Table(name = "role_permissions", schema = "dbo")
public class RolePermissionEntity {
    @EmbeddedId
    private RolePermissionId id;

    @MapsId("roleCode")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "role_code", nullable = false)
    private RoleEntity role;

    @MapsId("permissionCode")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "permission_code", nullable = false)
    private PermissionEntity permission;

    @Column(name = "granted_at", nullable = false)
    private OffsetDateTime grantedAt;

    @Column(name = "granted_by_user_id")
    private Long grantedByUserId;

    protected RolePermissionEntity() { }

    public RolePermissionEntity(RoleEntity role, PermissionEntity permission, Long grantedByUserId) {
        this.id = new RolePermissionId(role.getRoleCode(), permission.getPermissionCode());
        this.role = role;
        this.permission = permission;
        this.grantedAt = OffsetDateTime.now(java.time.ZoneOffset.UTC);
        this.grantedByUserId = grantedByUserId;
    }

    public RolePermissionId getId() { return id; }
    public PermissionEntity getPermission() { return permission; }
}
