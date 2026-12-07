package ma.credit360.modules.client.api.dto;

import java.time.LocalDate;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateClientRequest(
        @NotBlank @Size(max = 40) String nationalId,
        @NotBlank @Size(max = 120) String firstName,
        @NotBlank @Size(max = 120) String lastName,
        @NotNull @PastOrPresent LocalDate birthDate,
        @Pattern(regexp = "^(CELIBATAIRE|MARIE|DIVORCE|VEUF)$") @Size(max = 30) String maritalStatus,
        @Min(0) Integer dependentsCount,
        @NotBlank @Size(max = 40) String phone,
        @Email @Size(max = 320) String email,
        @NotBlank @Size(max = 1000) String address,
        @NotBlank @Size(max = 100) String city,
        @NotBlank @Size(max = 100) String country,
        @NotBlank @Pattern(regexp = "^(SALARIE|FONCTIONNAIRE|INDEPENDANT|COMMERCANT|PROFESSION_LIBERALE|RETRAITE|SANS_EMPLOI|AUTRE)$")
                @Size(max = 40) String employmentStatus,
        @Size(max = 160) String profession) { }
