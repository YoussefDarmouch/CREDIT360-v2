package ma.credit360.modules.credit.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record InsuranceCancelRequest(@NotBlank @Size(max=1500) String reason) { }
