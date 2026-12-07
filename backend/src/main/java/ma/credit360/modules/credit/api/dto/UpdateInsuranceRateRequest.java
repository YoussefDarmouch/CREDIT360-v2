package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateInsuranceRateRequest(@NotBlank @Size(max=120) String displayName,
        @DecimalMin("0.0") BigDecimal annualPremiumRate,boolean active) { }
