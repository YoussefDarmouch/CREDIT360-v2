package ma.credit360.modules.credit.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateCollectionActionRequest(@NotBlank @Pattern(regexp = "RELANCE|MISE_EN_DEMEURE|PROCEDURE") String actionType,
        @NotBlank @Size(max = 1500) String reason) { }
