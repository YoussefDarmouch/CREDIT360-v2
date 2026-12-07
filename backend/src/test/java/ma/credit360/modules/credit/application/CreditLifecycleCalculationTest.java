package ma.credit360.modules.credit.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class CreditLifecycleCalculationTest {
    private final ContractPdfGenerator pdf = new ContractPdfGenerator();

    @Test
    void computesNominalMonthlyRateFromAnnualPercentageWithDecimalArithmetic() {
        assertThat(CreditLifecycleService.monthlyPayment(new BigDecimal("150000.00"), new BigDecimal("5.500000"), 60))
                .isEqualByComparingTo("2865.17");
        assertThat(CreditLifecycleService.monthlyPayment(new BigDecimal("1200.00"), BigDecimal.ZERO, 12))
                .isEqualByComparingTo("100.00");
    }

    @Test
    void createsPdfFromApprovedSnapshotAndLabelsItAsDemonstration() {
        byte[] bytes = pdf.generate("D-TEST", 1, "Nora Client", "AB1234", "Automobile démo", "150000.00", 60, "5.500000");
        String content = new String(bytes, StandardCharsets.ISO_8859_1);
        assertThat(content).startsWith("%PDF-1.4").contains("D-TEST", "150000.00 MAD", "5.500000 %", "sans valeur contractuelle bancaire")
                .endsWith("%%EOF\n");
    }
}
