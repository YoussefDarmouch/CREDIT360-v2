package ma.credit360.modules.credit.api.dto;

import java.time.LocalDate;
import java.util.UUID;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record GuaranteeConstitutionRequest(@NotBlank @Size(max=150) String registrationReference,
        @NotNull LocalDate registeredOn, @NotNull UUID proofFileId) { }
