package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;

public record TopUpSimulationDto(BigDecimal newFinancingAmount,BigDecimal settlementAmount,
        BigDecimal feesAmount,BigDecimal insuranceAmount,BigDecimal netAmount,String currencyCode) { }
