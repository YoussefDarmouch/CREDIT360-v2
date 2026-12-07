package ma.credit360.modules.auth.infrastructure.persistence.repository;

import java.util.List;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserPermissionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserPermissionRepository extends JpaRepository<UserPermissionEntity, Long> {
    @Query("select up.permission.permissionCode from UserPermissionEntity up where up.user.id = :userId and up.effect = 'DENY'")
    List<String> findDeniedCodes(@Param("userId") Long userId);

    @Query("select up from UserPermissionEntity up join fetch up.permission where up.user.id = :userId order by up.permission.permissionCode")
    List<UserPermissionEntity> findAllForUser(@Param("userId") Long userId);
}
