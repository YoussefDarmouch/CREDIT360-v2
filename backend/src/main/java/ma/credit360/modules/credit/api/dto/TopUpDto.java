package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

public record TopUpDto(long id,String reference,String existingCreditReference,String newApplicationReference,
        BigDecimal outstandingBalanceSnapshot,BigDecimal newFinancingAmount,BigDecimal feesAmount,
        BigDecimal insuranceAmount,String status,Long requestedByUserId,Long decidedByUserId,
        OffsetDateTime createdAt,OffsetDateTime decidedAt,
        List<RepaymentAllocationRequest> settlementAllocations) { }
