package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InstallmentDto(int number, LocalDate dueDate, BigDecimal principalDue,
        BigDecimal interestDue, String status, BigDecimal principalRemaining,
        BigDecimal interestRemaining) { }
