package ma.credit360.modules.admin.api.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RequiredDocumentChangeRequest(
        Long id,
        @NotBlank @Size(max = 200) String label,
        @NotNull Boolean required,
        @NotNull @Min(0) Integer displayOrder,
        @NotNull Boolean active,
        Integer expectedVersion) { }
