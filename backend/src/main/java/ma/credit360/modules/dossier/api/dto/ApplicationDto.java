package ma.credit360.modules.dossier.api.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import ma.credit360.modules.client.api.dto.ClientDto;

public record ApplicationDto(Long id, String reference, String status, ClientDto client, Long assignedAnalystUserId,
        String productCode, String productLabel, String productFamily, BigDecimal requestedAmount,
        int durationMonths, BigDecimal monthlyIncome, BigDecimal monthlyCharges, BigDecimal annualRate,
        BigDecimal minAmount, BigDecimal maxAmount, int minDurationMonths, int maxDurationMonths,
        int productVersion, OffsetDateTime createdAt, OffsetDateTime updatedAt, String version,
        boolean complete, List<Long> missingRequiredRequirementIds, List<ApplicationRequirementDto> requirements,
        List<AnalysisDto> analyses, List<ComplementDto> complements, List<DecisionDto> decisions,
        List<ApplicationStatusEventDto> statusHistory) { }
