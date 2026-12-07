package ma.credit360.modules.admin.api.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CreateAdminUserRequest(
        @NotBlank @Size(max = 100) String firstName,
        @NotBlank @Size(max = 100) String lastName,
        @NotBlank @Size(max = 80) String professionalRegistration,
        @NotBlank @Email @Size(max = 320) String professionalEmail,
        @Size(max = 40) String professionalPhone,
        @NotBlank @Size(max = 160) String professionalFunction,
        @NotBlank @Pattern(regexp = "CONSEILLER|ANALYSTE|RESPONSABLE|ADMINISTRATEUR") String roleCode,
        @NotNull Boolean active,
        @NotBlank @Size(min = 12, max = 72) String temporaryPassword,
        List<@NotBlank String> deniedPermissionCodes) {
    public CreateAdminUserRequest(String firstName, String lastName, String professionalRegistration,
            String professionalEmail, String professionalPhone, String professionalFunction,
            String roleCode, Boolean active, String temporaryPassword) {
        this(firstName, lastName, professionalRegistration, professionalEmail, professionalPhone,
                professionalFunction, roleCode, active, temporaryPassword, List.of());
    }
}
