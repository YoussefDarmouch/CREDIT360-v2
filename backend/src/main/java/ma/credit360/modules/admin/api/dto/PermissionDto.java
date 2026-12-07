package ma.credit360.modules.admin.api.dto;

public record PermissionDto(String permissionCode, String description, boolean assigned,
        boolean customizable) { }
