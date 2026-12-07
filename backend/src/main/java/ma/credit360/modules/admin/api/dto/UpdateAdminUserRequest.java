package ma.credit360.modules.admin.api.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateAdminUserRequest(
        @Size(max = 100) String firstName,
        @Size(max = 100) String lastName,
        @Size(max = 80) String professionalRegistration,
        @NotBlank @Email @Size(max = 320) String professionalEmail,
        @Size(max = 40) String professionalPhone,
        @Size(max = 160) String professionalFunction,
        @NotBlank @Pattern(regexp = "CONSEILLER|ANALYSTE|RESPONSABLE|ADMINISTRATEUR") String roleCode,
        @NotNull Boolean active,
        @NotBlank String version) { }
