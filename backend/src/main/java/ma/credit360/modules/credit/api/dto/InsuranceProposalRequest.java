package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record InsuranceProposalRequest(@NotBlank @Size(max=40) String creditReference,
        @NotBlank @Size(max=50) String insuranceType,@DecimalMin("0.01") BigDecimal insuredCapital) { }
