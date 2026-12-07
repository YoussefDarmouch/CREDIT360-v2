package ma.credit360.modules.admin.api.dto;

import java.util.List;

public record UserPermissionDomainDto(String domainCode, List<UserPermissionEntryDto> permissions) { }
