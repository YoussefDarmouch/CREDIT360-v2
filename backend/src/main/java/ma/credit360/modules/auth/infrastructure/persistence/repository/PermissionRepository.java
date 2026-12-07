package ma.credit360.modules.auth.infrastructure.persistence.repository;

import ma.credit360.modules.auth.infrastructure.persistence.entity.PermissionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PermissionRepository extends JpaRepository<PermissionEntity, String> {
    List<PermissionEntity> findByActiveTrueOrderByDomainCodeAscPermissionCodeAsc();
}
