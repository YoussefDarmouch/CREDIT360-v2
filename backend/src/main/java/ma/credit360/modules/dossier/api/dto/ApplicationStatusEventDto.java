package ma.credit360.modules.dossier.api.dto;

import java.time.OffsetDateTime;

public record ApplicationStatusEventDto(String oldStatus, String newStatus, String actionCode,
        String comment, Long actorUserId, OffsetDateTime occurredAt) { }
