package ma.credit360.modules.simulation.application;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import org.springframework.stereotype.Component;

/** Pure financial formula service. It receives the product rate and eligibility threshold from persisted configuration. */
@Component
public class CreditSimulationCalculator {
    private static final MathContext MC = MathContext.DECIMAL128;
    private static final BigDecimal ONE_HUNDRED = new BigDecimal("100");
    private static final BigDecimal ZERO = BigDecimal.ZERO;
    private static final int MONEY_SCALE = 2;
    private static final int RATIO_SCALE = 6;

    public CreditSimulationCalculation calculate(BigDecimal principal, int durationMonths, BigDecimal annualRatePercent,
            BigDecimal monthlyIncome, BigDecimal monthlyCharges, BigDecimal maximumDebtRatioPercent) {
        require(principal != null && principal.signum() > 0, "Le montant doit être positif.");
        require(durationMonths > 0, "La durée doit être positive.");
        require(annualRatePercent != null && annualRatePercent.signum() >= 0, "Le taux annuel est invalide.");
        require(monthlyIncome != null && monthlyIncome.signum() > 0, "Le revenu mensuel net doit être positif.");
        require(monthlyCharges != null && monthlyCharges.signum() >= 0, "Les charges mensuelles ne peuvent pas être négatives.");
        require(maximumDebtRatioPercent != null && maximumDebtRatioPercent.signum() > 0
                && maximumDebtRatioPercent.compareTo(ONE_HUNDRED) <= 0, "Le seuil d’endettement configuré est invalide.");

        BigDecimal monthlyRate = annualRatePercent.divide(new BigDecimal("1200"), MC);
        BigDecimal exactPayment;
        if (monthlyRate.signum() == 0) {
            exactPayment = principal.divide(BigDecimal.valueOf(durationMonths), MC);
        } else {
            BigDecimal growth = BigDecimal.ONE.add(monthlyRate, MC);
            BigDecimal discount = BigDecimal.ONE.divide(growth.pow(durationMonths, MC), MC);
            BigDecimal denominator = BigDecimal.ONE.subtract(discount, MC);
            exactPayment = principal.multiply(monthlyRate, MC).divide(denominator, MC);
        }

        BigDecimal monthlyPayment = exactPayment.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal totalCost = exactPayment.multiply(BigDecimal.valueOf(durationMonths), MC)
                .setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal interestCost = totalCost.subtract(principal).setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        BigDecimal exactDebtRatio = monthlyCharges.add(exactPayment, MC)
                .multiply(ONE_HUNDRED, MC).divide(monthlyIncome, MC);
        BigDecimal debtRatio = exactDebtRatio.setScale(RATIO_SCALE, RoundingMode.HALF_UP);
        boolean eligible = exactDebtRatio.compareTo(maximumDebtRatioPercent) <= 0;
        String reason = eligible ? null : "Le taux d’endettement dépasse le seuil de "
                + maximumDebtRatioPercent.stripTrailingZeros().toPlainString() + " %.";
        return new CreditSimulationCalculation(monthlyPayment, totalCost, interestCost, debtRatio, eligible, reason);
    }

    private static void require(boolean condition, String message) {
        if (!condition) throw new IllegalArgumentException(message);
    }
}
