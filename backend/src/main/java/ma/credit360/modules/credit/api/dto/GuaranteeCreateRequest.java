package ma.credit360.modules.credit.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record GuaranteeCreateRequest(
        @Pattern(regexp="HYPOTHEQUE|GAGE") String type,
        @NotBlank @Size(max=1000) String designation) { }
