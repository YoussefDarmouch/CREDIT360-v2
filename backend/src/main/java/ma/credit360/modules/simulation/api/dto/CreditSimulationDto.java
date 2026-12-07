package ma.credit360.modules.simulation.api.dto;

import java.time.OffsetDateTime;

/** Financial decimals are serialized as strings to preserve exact decimal representation in clients. */
public record CreditSimulationDto(Long id, Long applicationId, Long clientId, String productCode, String productLabel,
        String principalAmount, int durationMonths, String annualRate, String monthlyIncome, String monthlyCharges,
        String monthlyPayment, String totalCost, String interestCost, String debtRatio,
        boolean eligible, String ineligibilityReason, OffsetDateTime createdAt) { }
