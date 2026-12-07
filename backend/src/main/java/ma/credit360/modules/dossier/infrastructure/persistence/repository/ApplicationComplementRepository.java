package ma.credit360.modules.dossier.infrastructure.persistence.repository;

import java.util.List;
import java.util.Optional;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.ApplicationComplementEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface ApplicationComplementRepository extends JpaRepository<ApplicationComplementEntity, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from ApplicationComplementEntity c where c.id=:id and c.applicationId=:applicationId")
    Optional<ApplicationComplementEntity> lockByIdAndApplicationId(@Param("id") Long id,
            @Param("applicationId") Long applicationId);
    List<ApplicationComplementEntity> findByApplicationIdOrderByRequestedAtDesc(Long applicationId);
    boolean existsByApplicationIdAndStatusCodeIn(Long applicationId, List<String> statusCodes);
}
