package ma.credit360.modules.admin.api.dto;

import java.time.OffsetDateTime;

public record SystemParameterDto(String parameterKey, String valueType, String value,
        String description, int version, OffsetDateTime changedAt) { }
