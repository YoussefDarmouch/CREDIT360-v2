package ma.credit360.modules.admin.api.dto;

import java.util.List;

public record PermissionDomainDto(String domainCode, List<PermissionDto> permissions) { }
