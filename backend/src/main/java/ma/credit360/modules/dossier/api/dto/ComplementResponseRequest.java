package ma.credit360.modules.dossier.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ComplementResponseRequest(@NotBlank @Size(max = 2000) String responseText) { }
