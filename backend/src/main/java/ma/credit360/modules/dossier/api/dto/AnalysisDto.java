package ma.credit360.modules.dossier.api.dto;

import java.time.OffsetDateTime;

public record AnalysisDto(Long id, int revisionNumber, String debtRatio, String estimatedMonthlyPayment,
        String repaymentCapacity, boolean eligible, String observations, boolean completed,
        OffsetDateTime analyzedAt) { }
