package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

public record RepaymentDto(long id, String creditReference, String paymentReference, BigDecimal amount,
        OffsetDateTime paidAt, List<RepaymentAllocationRequest> allocations) { }
