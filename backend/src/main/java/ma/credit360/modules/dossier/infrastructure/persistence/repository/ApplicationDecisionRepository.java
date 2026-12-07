package ma.credit360.modules.dossier.infrastructure.persistence.repository;

import java.util.List;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.ApplicationDecisionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationDecisionRepository extends JpaRepository<ApplicationDecisionEntity, Long> {
    List<ApplicationDecisionEntity> findByApplicationIdOrderByDecidedAtDesc(Long applicationId);
}
