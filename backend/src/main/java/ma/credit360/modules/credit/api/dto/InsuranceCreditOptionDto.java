package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;

public record InsuranceCreditOptionDto(String reference, String applicationReference, String clientName,
        BigDecimal outstandingPrincipal, String currency) { }
