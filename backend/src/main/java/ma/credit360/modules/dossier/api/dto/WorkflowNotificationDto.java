package ma.credit360.modules.dossier.api.dto;

import java.time.OffsetDateTime;

public record WorkflowNotificationDto(Long id, Long applicationId, String title, String message,
        String type, boolean read, OffsetDateTime createdAt, OffsetDateTime readAt) { }
