package ma.credit360.modules.admin.api.dto;

import java.util.List;

public record UserPermissionsDto(Long userId, String displayName, String roleCode, String version,
        List<String> inheritedPermissionCodes, List<String> deniedPermissionCodes,
        List<String> effectivePermissionCodes, List<UserPermissionDomainDto> domains) { }
