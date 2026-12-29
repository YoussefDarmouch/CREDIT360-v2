package ma.credit360.modules.dossier.infrastructure.persistence.repository;

import java.util.Optional;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.WorkflowNotificationEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import jakarta.persistence.LockModeType;

public interface WorkflowNotificationRepository extends JpaRepository<WorkflowNotificationEntity, Long> {
    Page<WorkflowNotificationEntity> findByRecipientUserIdOrderByCreatedAtDesc(Long recipientUserId, Pageable pageable);

    long countByRecipientUserIdAndReadAtIsNull(Long recipientUserId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select n from WorkflowNotificationEntity n where n.id=:id and n.recipientUserId=:recipientId")
    Optional<WorkflowNotificationEntity> lockForRecipient(@Param("id") Long id, @Param("recipientId") Long recipientId);
}
