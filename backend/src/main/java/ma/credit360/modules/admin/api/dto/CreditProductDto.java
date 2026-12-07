package ma.credit360.modules.admin.api.dto;

import com.fasterxml.jackson.databind.annotation.JsonSerialize;
import com.fasterxml.jackson.databind.ser.std.ToStringSerializer;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

public record CreditProductDto(String code, String label, String familyCode,
        @JsonSerialize(using = ToStringSerializer.class) BigDecimal annualRate,
        @JsonSerialize(using = ToStringSerializer.class) BigDecimal minAmount,
        @JsonSerialize(using = ToStringSerializer.class) BigDecimal maxAmount,
        int minDurationMonths, int maxDurationMonths,
        boolean active, int version, OffsetDateTime changedAt) { }
