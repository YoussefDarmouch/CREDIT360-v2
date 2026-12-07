package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record DelinquencyDto(Long id, long installmentId, int installmentNumber, String creditReference,
        String applicationReference, String clientName, LocalDate dueDate, int daysLate,
        String level, String status, BigDecimal principalRemaining, BigDecimal interestRemaining,
        List<CollectionActionDto> actions) { }
