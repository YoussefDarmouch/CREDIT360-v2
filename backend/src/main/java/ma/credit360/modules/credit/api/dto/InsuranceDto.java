package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.LocalDate;

public record InsuranceDto(long id,String reference,String applicationReference,String creditReference,
        String insuranceType,BigDecimal insuredCapital,BigDecimal annualPremiumRate,BigDecimal monthlyPremium,
        String status,String insurerName,OffsetDateTime subscribedAt,LocalDate effectiveOn) { }
