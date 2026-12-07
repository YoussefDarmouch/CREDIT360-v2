package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record TopUpInstallmentDto(int installmentNumber, LocalDate dueDate,
        BigDecimal principalRemaining, BigDecimal interestRemaining) { }
