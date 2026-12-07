package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateTopUpRequest(@NotBlank @Size(max=40) String creditReference,
        @NotBlank @Size(max=40) String newApplicationReference,
        @DecimalMin("0.01") BigDecimal newFinancingAmount,@NotNull @DecimalMin("0.00") BigDecimal feesAmount,
        @NotNull @DecimalMin("0.00") BigDecimal insuranceAmount,
        @NotEmpty List<@Valid RepaymentAllocationRequest> settlementAllocations) { }
