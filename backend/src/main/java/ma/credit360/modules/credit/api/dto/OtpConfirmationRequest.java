package ma.credit360.modules.credit.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.util.UUID;

public record OtpConfirmationRequest(UUID challengeId, @NotBlank @Pattern(regexp = "^[0-9]{6}$") String code) { }
