package ma.credit360.modules.dossier.infrastructure.persistence.repository;

import ma.credit360.modules.dossier.infrastructure.persistence.entity.ApplicationStatusHistoryEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ApplicationStatusHistoryRepository extends JpaRepository<ApplicationStatusHistoryEntity, Long> {
    List<ApplicationStatusHistoryEntity> findByApplicationIdOrderByOccurredAtDesc(Long applicationId);
}
