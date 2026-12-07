package ma.credit360.modules.admin.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResetAdminUserPasswordRequest(@NotBlank @Size(min = 12, max = 72) String temporaryPassword) { }
