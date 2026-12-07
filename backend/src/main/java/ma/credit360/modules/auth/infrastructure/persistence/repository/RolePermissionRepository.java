package ma.credit360.modules.auth.infrastructure.persistence.repository;

import java.util.List;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RolePermissionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RolePermissionId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface RolePermissionRepository extends JpaRepository<RolePermissionEntity, RolePermissionId> {
    @Query("select rp.permission.permissionCode from RolePermissionEntity rp "
            + "where rp.role.roleCode = :roleCode and rp.role.active = true and rp.permission.active = true "
            + "order by rp.permission.permissionCode")
    List<String> findActivePermissionCodes(@Param("roleCode") String roleCode);

    @Query("select rp from RolePermissionEntity rp join fetch rp.permission "
            + "where rp.role.roleCode = :roleCode order by rp.permission.domainCode, rp.permission.permissionCode")
    List<RolePermissionEntity> findAllForRole(@Param("roleCode") String roleCode);
}
