package ma.credit360.modules.dossier.api.dto;

import java.math.BigDecimal;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record DecisionRequest(@Positive @Digits(integer = 17, fraction = 2) BigDecimal approvedAmount,
        @Positive Integer approvedDurationMonths,
        @PositiveOrZero @Digits(integer = 3, fraction = 6) BigDecimal approvedAnnualRate,
        @Size(max = 2000) String reason,
        List<@Valid RequiredGuarantee> requiredGuarantees) {

    public DecisionRequest {
        requiredGuarantees = requiredGuarantees == null ? List.of() : List.copyOf(requiredGuarantees);
    }

    public DecisionRequest(BigDecimal approvedAmount, Integer approvedDurationMonths,
            BigDecimal approvedAnnualRate, String reason) {
        this(approvedAmount, approvedDurationMonths, approvedAnnualRate, reason, List.of());
    }

    public record RequiredGuarantee(@NotNull @Positive Long guaranteeId,
            @NotNull @Positive @Digits(integer = 17, fraction = 2) BigDecimal securedAmount) { }
}
