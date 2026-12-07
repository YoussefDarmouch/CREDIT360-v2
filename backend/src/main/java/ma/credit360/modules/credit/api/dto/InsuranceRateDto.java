package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;

public record InsuranceRateDto(String insuranceType,String displayName,BigDecimal annualPremiumRate,boolean active,String version) { }
