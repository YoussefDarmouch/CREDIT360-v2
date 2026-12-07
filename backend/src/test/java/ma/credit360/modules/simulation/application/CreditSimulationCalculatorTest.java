package ma.credit360.modules.simulation.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class CreditSimulationCalculatorTest {
    private final CreditSimulationCalculator calculator = new CreditSimulationCalculator();
    private final BigDecimal threshold = new BigDecimal("45.000000");

    @Test
    void calculatesReferenceZeroRateWithoutFeesOrInsurance() {
        var result = calculator.calculate(new BigDecimal("120000.00"), 120, BigDecimal.ZERO,
                new BigDecimal("5000.00"), new BigDecimal("500.00"), threshold);

        assertThat(result.monthlyPayment()).isEqualByComparingTo("1000.00");
        assertThat(result.totalCost()).isEqualByComparingTo("120000.00");
        assertThat(result.interestCost()).isEqualByComparingTo("0.00");
        assertThat(result.debtRatio()).isEqualByComparingTo("30.000000");
        assertThat(result.eligible()).isTrue();
    }

    @Test
    void calculatesPositiveRateWithHalfUpMoneyRounding() {
        var result = calculator.calculate(new BigDecimal("100000.00"), 12, new BigDecimal("12.000000"),
                new BigDecimal("25000.00"), new BigDecimal("1000.00"), threshold);

        assertThat(result.monthlyPayment()).isEqualByComparingTo("8884.88");
        assertThat(result.totalCost()).isEqualByComparingTo("106618.55");
        assertThat(result.interestCost()).isEqualByComparingTo("6618.55");
    }

    @Test
    void thresholdIsInclusiveAndEligibilityUsesTheUnroundedRatio() {
        var exact = calculator.calculate(new BigDecimal("120000.00"), 120, BigDecimal.ZERO,
                new BigDecimal("5000.00"), new BigDecimal("1250.00"), threshold);
        var below = calculator.calculate(new BigDecimal("120000.00"), 120, BigDecimal.ZERO,
                new BigDecimal("5000.00"), new BigDecimal("1249.99"), threshold);
        var above = calculator.calculate(new BigDecimal("120000.00"), 120, BigDecimal.ZERO,
                new BigDecimal("5000.00"), new BigDecimal("1250.01"), threshold);

        assertThat(exact.debtRatio()).isEqualByComparingTo("45.000000");
        assertThat(exact.eligible()).isTrue();
        assertThat(below.eligible()).isTrue();
        assertThat(above.debtRatio()).isGreaterThan(threshold);
        assertThat(above.eligible()).isFalse();
        assertThat(above.ineligibilityReason()).contains("45 %");
    }

    @Test
    void rejectsInvalidFinancialInputsAndInvalidThreshold() {
        assertThatThrownBy(() -> calculator.calculate(BigDecimal.ZERO, 12, BigDecimal.ONE,
                BigDecimal.TEN, BigDecimal.ZERO, threshold)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> calculator.calculate(BigDecimal.ONE, 0, BigDecimal.ONE,
                BigDecimal.TEN, BigDecimal.ZERO, threshold)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> calculator.calculate(BigDecimal.ONE, 12, BigDecimal.ONE,
                BigDecimal.ZERO, BigDecimal.ZERO, threshold)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> calculator.calculate(BigDecimal.ONE, 12, BigDecimal.ONE,
                BigDecimal.TEN, new BigDecimal("-0.01"), threshold)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> calculator.calculate(BigDecimal.ONE, 12, BigDecimal.ONE,
                BigDecimal.TEN, BigDecimal.ZERO, new BigDecimal("100.01"))).isInstanceOf(IllegalArgumentException.class);
    }
}
