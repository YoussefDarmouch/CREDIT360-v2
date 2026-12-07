package ma.credit360.modules.dossier.api.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

public record ApplicationSummaryDto(Long id, String reference, Long clientId, String clientName,
        String productCode, String productLabel, String status, BigDecimal requestedAmount,
        int durationMonths, OffsetDateTime createdAt, OffsetDateTime updatedAt) { }
