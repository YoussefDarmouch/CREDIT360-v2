package ma.credit360.modules.credit.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record CreateReleaseRequest(@Positive long collateralId, @NotBlank @Size(max = 1500) String reason) { }
