package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record GuaranteeRequirementRequest(@NotNull @Positive Long decisionId,
        @NotNull @Positive @Digits(integer=17,fraction=2) BigDecimal securedAmount) { }
