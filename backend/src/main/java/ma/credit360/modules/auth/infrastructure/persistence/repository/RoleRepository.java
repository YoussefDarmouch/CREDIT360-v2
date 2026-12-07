package ma.credit360.modules.auth.infrastructure.persistence.repository;

import java.util.Optional;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface RoleRepository extends JpaRepository<RoleEntity, String> {
    Optional<RoleEntity> findByRoleCodeAndActiveTrue(String roleCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from RoleEntity r where r.roleCode = :roleCode")
    Optional<RoleEntity> lockByRoleCode(@Param("roleCode") String roleCode);
}
