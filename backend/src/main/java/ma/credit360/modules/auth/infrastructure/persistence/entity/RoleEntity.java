package ma.credit360.modules.auth.infrastructure.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "roles", schema = "dbo")
public class RoleEntity {
    @Id
    @Column(name = "role_code", nullable = false, length = 32)
    private String roleCode;

    @Column(name = "display_name", nullable = false, length = 100)
    private String displayName;

    @Column(name = "active", nullable = false)
    private boolean active;

    protected RoleEntity() { }

    public RoleEntity(String roleCode, String displayName) {
        this.roleCode = roleCode;
        this.displayName = displayName;
        this.active = true;
    }

    public String getRoleCode() { return roleCode; }
    public String getDisplayName() { return displayName; }
    public boolean isActive() { return active; }
}
