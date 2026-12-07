package ma.credit360.modules.dossier.api.dto;

import java.time.OffsetDateTime;
import java.util.List;

public record ComplementDto(Long id, String status, String reason, String responseText,
        List<Long> requirementIds, Long requestedByUserId, OffsetDateTime requestedAt,
        OffsetDateTime respondedAt) { }
