package ma.credit360.modules.admin.api.dto;

import java.util.List;

public record RolePermissionsDto(String roleCode, String displayName, List<PermissionDomainDto> domains) { }
