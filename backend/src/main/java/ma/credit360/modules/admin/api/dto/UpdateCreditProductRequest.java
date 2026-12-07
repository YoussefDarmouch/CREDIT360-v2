package ma.credit360.modules.admin.api.dto;

import java.math.BigDecimal;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateCreditProductRequest(
        @NotBlank @Size(max = 150) String label,
        @NotBlank @Size(max = 40) String familyCode,
        @NotNull @DecimalMin("0") @Digits(integer = 3, fraction = 6) BigDecimal annualRate,
        @NotNull @DecimalMin("0") @Digits(integer = 17, fraction = 2) BigDecimal minAmount,
        @NotNull @DecimalMin("0") @Digits(integer = 17, fraction = 2) BigDecimal maxAmount,
        @Min(1) int minDurationMonths,
        @Min(1) int maxDurationMonths,
        @NotNull Boolean active,
        @Min(1) int expectedVersion) { }
