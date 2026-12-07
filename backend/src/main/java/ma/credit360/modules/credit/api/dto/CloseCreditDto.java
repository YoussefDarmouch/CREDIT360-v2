package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;

public record CloseCreditDto(String reference, String status, BigDecimal outstandingPrincipal) { }
