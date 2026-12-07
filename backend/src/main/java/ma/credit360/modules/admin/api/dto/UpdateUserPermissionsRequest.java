package ma.credit360.modules.admin.api.dto;

import java.util.List;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record UpdateUserPermissionsRequest(@NotNull List<@NotBlank String> deniedPermissionCodes,
        @NotBlank String version) { }
