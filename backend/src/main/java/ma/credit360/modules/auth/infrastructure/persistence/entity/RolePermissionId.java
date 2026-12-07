package ma.credit360.modules.auth.infrastructure.persistence.entity;

import java.io.Serializable;
import java.util.Objects;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public class RolePermissionId implements Serializable {
    @Column(name = "role_code", nullable = false, length = 32)
    private String roleCode;

    @Column(name = "permission_code", nullable = false, length = 100)
    private String permissionCode;

    protected RolePermissionId() { }
    public RolePermissionId(String roleCode, String permissionCode) {
        this.roleCode = roleCode;
        this.permissionCode = permissionCode;
    }

    @Override public boolean equals(Object other) {
        if (this == other) return true;
        if (!(other instanceof RolePermissionId that)) return false;
        return Objects.equals(roleCode, that.roleCode) && Objects.equals(permissionCode, that.permissionCode);
    }
    @Override public int hashCode() { return Objects.hash(roleCode, permissionCode); }
}
