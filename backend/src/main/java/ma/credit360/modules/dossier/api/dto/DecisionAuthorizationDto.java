package ma.credit360.modules.dossier.api.dto;

import java.math.BigDecimal;

public record DecisionAuthorizationDto(boolean authorized, String currentRole, String requiredRole,
        BigDecimal minimumAmount, BigDecimal maximumAmount, String reason) { }
