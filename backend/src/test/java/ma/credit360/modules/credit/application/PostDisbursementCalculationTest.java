package ma.credit360.modules.credit.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class PostDisbursementCalculationTest {
    @Test
    void calculatesMonthlyInsurancePremiumFromAnnualPercentageWithoutFloatingPoint() {
        assertThat(PostDisbursementService.monthlyInsurancePremium(new BigDecimal("120000.00"),new BigDecimal("3.000000")))
                .isEqualByComparingTo("300.00");
        assertThat(PostDisbursementService.monthlyInsurancePremium(new BigDecimal("1000.00"),new BigDecimal("1.000000")))
                .isEqualByComparingTo("0.83");
    }

    @Test
    void allowsPhysicalInsuranceRateDeletionRegardlessOfHistoryWhenItHasNeverBeenUsed() {
        assertThat(PostDisbursementService.canPhysicallyDeleteInsuranceRate(false)).isTrue();
        assertThat(PostDisbursementService.canPhysicallyDeleteInsuranceRate(true)).isFalse();
    }
}
