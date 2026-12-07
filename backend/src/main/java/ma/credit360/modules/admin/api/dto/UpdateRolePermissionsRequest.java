package ma.credit360.modules.admin.api.dto;

import java.util.List;
import jakarta.validation.constraints.NotNull;

public record UpdateRolePermissionsRequest(@NotNull List<String> permissionCodes) { }
