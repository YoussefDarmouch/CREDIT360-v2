package ma.credit360.modules.auth.application;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import ma.credit360.modules.auth.infrastructure.persistence.entity.AuditLogEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.AuditLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import jakarta.persistence.EntityManager;

@Service
public class AuditService {
    private final AuditLogRepository auditLogs;
    private final EntityManager entityManager;

    public AuditService(AuditLogRepository auditLogs, EntityManager entityManager) {
        this.auditLogs = auditLogs;
        this.entityManager = entityManager;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(Long actorUserId, String action, String entityReference) {
        UserEntity actor = actorUserId == null ? null : entityManager.getReference(UserEntity.class, actorUserId);
        auditLogs.save(new AuditLogEntity(actor, action, "AUTH", entityReference, null,
                OffsetDateTime.now(ZoneOffset.UTC), UUID.randomUUID()));
    }

    @Transactional
    public void recordAdministrative(Long actorUserId, String action, String entityType,
                                     String entityReference, String safeDetailsJson) {
        UserEntity actor = actorUserId == null ? null : entityManager.getReference(UserEntity.class, actorUserId);
        auditLogs.save(new AuditLogEntity(actor, action, entityType, entityReference, safeDetailsJson,
                OffsetDateTime.now(ZoneOffset.UTC), UUID.randomUUID()));
    }
}
