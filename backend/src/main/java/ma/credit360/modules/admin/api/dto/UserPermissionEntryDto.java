package ma.credit360.modules.admin.api.dto;

public record UserPermissionEntryDto(String permissionCode, String description, boolean inherited,
        boolean denied, boolean effective, boolean customizable) { }
