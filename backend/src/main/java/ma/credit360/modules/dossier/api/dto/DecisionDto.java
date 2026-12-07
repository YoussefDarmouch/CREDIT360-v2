package ma.credit360.modules.dossier.api.dto;

import java.time.OffsetDateTime;

public record DecisionDto(Long id, String type, String reason, String approvedAmount,
        Integer approvedDurationMonths, String approvedAnnualRate, String authorizationSnapshotAmount,
        String currencyCode, Long decidedByUserId, OffsetDateTime decidedAt) { }
