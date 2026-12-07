package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record GuaranteeAssessmentRequest(@NotNull @PositiveOrZero @Digits(integer=17,fraction=2) BigDecimal value,
        @NotNull LocalDate assessedOn, @Size(max=2000) String observations) { }
