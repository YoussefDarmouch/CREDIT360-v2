package ma.credit360.modules.admin.api.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record AdminAuditDto(Long id, Long actorUserId, String actorEmail, String actionCode,
                            String entityType, String entityReference, OffsetDateTime occurredAt,
                            UUID correlationId) { }
