package ma.credit360.modules.dossier.infrastructure.persistence.repository;

import java.util.List;
import java.util.Optional;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.ApplicationAnalysisEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationAnalysisRepository extends JpaRepository<ApplicationAnalysisEntity, Long> {
    List<ApplicationAnalysisEntity> findByApplicationIdOrderByRevisionNumberDesc(Long applicationId);
    Optional<ApplicationAnalysisEntity> findFirstByApplicationIdOrderByRevisionNumberDesc(Long applicationId);
    int countByApplicationId(Long applicationId);
}
