package ma.credit360.modules.simulation.application;

import java.math.BigDecimal;

public record CreditSimulationCalculation(BigDecimal monthlyPayment, BigDecimal totalCost,
        BigDecimal interestCost, BigDecimal debtRatio, boolean eligible, String ineligibilityReason) { }
