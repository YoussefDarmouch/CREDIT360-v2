package ma.credit360.modules.simulation.api.dto;

import java.math.BigDecimal;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record CreateSimulationRequest(
        @NotBlank @Size(max = 50) String productCode,
        Long clientId,
        @NotNull @Positive @Digits(integer = 17, fraction = 2) BigDecimal principalAmount,
        @NotNull @Positive Integer durationMonths,
        @NotNull @Positive @Digits(integer = 17, fraction = 2) BigDecimal monthlyIncome,
        @NotNull @PositiveOrZero @Digits(integer = 17, fraction = 2) BigDecimal monthlyCharges) { }
