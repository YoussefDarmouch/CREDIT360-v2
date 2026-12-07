package ma.credit360.modules.credit.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record GuaranteeUpdateRequest(@NotBlank @Size(max=1000) String designation) { }
