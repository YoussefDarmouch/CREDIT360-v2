package ma.credit360.modules.simulation.infrastructure.persistence.repository;

import java.util.Optional;
import ma.credit360.modules.simulation.infrastructure.persistence.entity.CreditSimulationEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface CreditSimulationRepository extends JpaRepository<CreditSimulationEntity, Long> {
    Page<CreditSimulationEntity> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);
    Optional<CreditSimulationEntity> findByIdAndUserId(Long id, Long userId);
    Optional<CreditSimulationEntity> findFirstByApplicationIdOrderByCreatedAtDesc(Long applicationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from CreditSimulationEntity s where s.id = :id and s.userId = :userId")
    Optional<CreditSimulationEntity> lockByIdAndUserId(@Param("id") Long id, @Param("userId") Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from CreditSimulationEntity s where s.applicationId = :applicationId and s.userId = :userId")
    java.util.List<CreditSimulationEntity> lockByApplicationIdAndUserId(@Param("applicationId") Long applicationId,
            @Param("userId") Long userId);
}
