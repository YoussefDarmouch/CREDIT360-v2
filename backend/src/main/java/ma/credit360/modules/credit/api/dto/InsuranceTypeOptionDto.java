package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;

public record InsuranceTypeOptionDto(String insuranceType, String displayName, BigDecimal annualPremiumRate) { }
