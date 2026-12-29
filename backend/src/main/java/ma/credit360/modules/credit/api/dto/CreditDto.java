package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CreditDto(long id, String reference, String applicationReference, BigDecimal principalAmount,
        BigDecimal annualRate, int durationMonths, BigDecimal monthlyPayment, BigDecimal outstandingPrincipal,
        String currency, LocalDate disbursedOn, String status, String clientName) {
    public CreditDto(long id, String reference, String applicationReference, BigDecimal principalAmount,
            BigDecimal annualRate, int durationMonths, BigDecimal monthlyPayment, BigDecimal outstandingPrincipal,
            String currency, LocalDate disbursedOn, String status) {
        this(id, reference, applicationReference, principalAmount, annualRate, durationMonths, monthlyPayment,
                outstandingPrincipal, currency, disbursedOn, status, "");
    }
}
