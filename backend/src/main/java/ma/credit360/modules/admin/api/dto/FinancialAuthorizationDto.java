package ma.credit360.modules.admin.api.dto;

import java.time.OffsetDateTime;

public record FinancialAuthorizationDto(Long id, String roleCode, String minAmount,
        String maxAmount, String currencyCode, boolean canValidate, boolean active,
        OffsetDateTime effectiveFrom, OffsetDateTime effectiveTo, String changeReason, String version) { }
