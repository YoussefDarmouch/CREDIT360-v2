package ma.credit360.modules.auth.infrastructure.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "permissions", schema = "dbo")
public class PermissionEntity {
    @Id
    @Column(name = "permission_code", nullable = false, length = 100)
    private String permissionCode;

    @Column(name = "domain_code", nullable = false, length = 50)
    private String domainCode;

    @Column(name = "description", nullable = false, length = 300)
    private String description;

    @Column(name = "active", nullable = false)
    private boolean active;

    protected PermissionEntity() { }
    public String getPermissionCode() { return permissionCode; }
    public String getDomainCode() { return domainCode; }
    public String getDescription() { return description; }
    public boolean isActive() { return active; }
}
