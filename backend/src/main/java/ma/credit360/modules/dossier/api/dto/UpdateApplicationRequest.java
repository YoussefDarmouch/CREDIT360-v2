package ma.credit360.modules.dossier.api.dto;

import java.math.BigDecimal;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

public record UpdateApplicationRequest(
        @NotNull @Positive @Digits(integer = 17, fraction = 2) BigDecimal requestedAmount,
        @NotNull @Positive Integer durationMonths,
        @NotNull @Positive @Digits(integer = 17, fraction = 2) BigDecimal monthlyIncome,
        @NotNull @PositiveOrZero @Digits(integer = 17, fraction = 2) BigDecimal monthlyCharges) { }
