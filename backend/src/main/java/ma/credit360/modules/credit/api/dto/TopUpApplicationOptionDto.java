package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;

public record TopUpApplicationOptionDto(String reference, String clientName, String productLabel,
        BigDecimal requestedAmount, int durationMonths) { }
