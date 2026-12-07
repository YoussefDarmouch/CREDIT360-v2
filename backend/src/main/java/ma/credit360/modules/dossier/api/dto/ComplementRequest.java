package ma.credit360.modules.dossier.api.dto;

import java.util.List;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ComplementRequest(@NotBlank @Size(max = 2000) String reason,
        @Size(max = 50) List<Long> requirementIds) { }
