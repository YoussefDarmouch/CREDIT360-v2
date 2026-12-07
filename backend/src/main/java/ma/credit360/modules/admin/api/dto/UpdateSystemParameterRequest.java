package ma.credit360.modules.admin.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record UpdateSystemParameterRequest(@NotNull String value, @NotNull Integer expectedVersion) { }
