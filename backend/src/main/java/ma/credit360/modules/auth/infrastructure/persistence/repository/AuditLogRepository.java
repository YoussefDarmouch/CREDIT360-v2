package ma.credit360.modules.auth.infrastructure.persistence.repository;

import ma.credit360.modules.auth.infrastructure.persistence.entity.AuditLogEntity;
import java.time.OffsetDateTime;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface AuditLogRepository extends JpaRepository<AuditLogEntity, Long> {
    @Query(value = "select a from AuditLogEntity a left join fetch a.actor u "
            + "where (:actorId is null or u.id = :actorId) "
            + "and (:action is null or lower(a.actionCode) like lower(concat('%', :action, '%'))) "
            + "and (:entityType is null or lower(a.entityType) = lower(:entityType)) "
            + "and (:fromAt is null or a.occurredAt >= :fromAt) "
            + "and (:toAt is null or a.occurredAt < :toAt) "
            + "order by a.occurredAt desc",
            countQuery = "select count(a) from AuditLogEntity a left join a.actor u "
                    + "where (:actorId is null or u.id = :actorId) "
                    + "and (:action is null or lower(a.actionCode) like lower(concat('%', :action, '%'))) "
                    + "and (:entityType is null or lower(a.entityType) = lower(:entityType)) "
                    + "and (:fromAt is null or a.occurredAt >= :fromAt) "
                    + "and (:toAt is null or a.occurredAt < :toAt)")
    Page<AuditLogEntity> searchAdminAudit(@Param("actorId") Long actorId,
            @Param("action") String action, @Param("entityType") String entityType,
            @Param("fromAt") OffsetDateTime fromAt, @Param("toAt") OffsetDateTime toAt,
            Pageable pageable);

    List<AuditLogEntity> findTop10ByActionCodeStartingWithOrderByOccurredAtDesc(String prefix);
}
