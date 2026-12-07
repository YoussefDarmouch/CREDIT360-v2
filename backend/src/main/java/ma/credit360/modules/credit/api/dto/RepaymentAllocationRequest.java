package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record RepaymentAllocationRequest(@NotNull @Positive Integer installmentNumber,
        @NotNull @Min(0) @Digits(integer = 17, fraction = 2) BigDecimal principalAmount,
        @NotNull @Min(0) @Digits(integer = 17, fraction = 2) BigDecimal interestAmount) { }
