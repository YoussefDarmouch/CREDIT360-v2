package ma.credit360.modules.credit.application;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds isolated development-only demo credits with unpaid installments overdue by
 * 15, 45, 75, and 100 days so the RESPONSABLE collection workflow can be validated manually.
 */
@Component
@Profile("dev")
public class DemoDelinquencySeeder implements ApplicationRunner {
    private final JdbcTemplate jdbc;
    private final PostDisbursementService postDisbursementService;

    public DemoDelinquencySeeder(JdbcTemplate jdbc, PostDisbursementService postDisbursementService) {
        this.jdbc = jdbc;
        this.postDisbursementService = postDisbursementService;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Integer existing = jdbc.queryForObject(
                "SELECT COUNT(*) FROM dbo.credits WHERE reference IN (N'CRD-DEMO-015', N'CRD-DEMO-045', N'CRD-DEMO-075', N'CRD-DEMO-100')",
                Integer.class);
        if (existing != null && existing > 0) {
            return;
        }

        Long advisorId = jdbc.query(
                "SELECT TOP (1) id FROM dbo.users WHERE email = N'conseiller@credit360.ma'",
                rs -> rs.next() ? rs.getLong(1) : null);
        String productCode = jdbc.query(
                "SELECT TOP (1) product_code FROM dbo.credit_products WHERE active = 1 ORDER BY product_code",
                rs -> rs.next() ? rs.getString(1) : null);
        if (advisorId == null || productCode == null) {
            return;
        }

        Long clientId = jdbc.query(
                "SELECT TOP (1) id FROM dbo.clients WHERE national_id = N'DEMO-IMP-01'",
                rs -> rs.next() ? rs.getLong(1) : null);
        if (clientId == null) {
            jdbc.update(
                    "INSERT dbo.clients(national_id, last_name, first_name, phone, email, address, profession, created_by_user_id) "
                            + "VALUES (N'DEMO-IMP-01', N'Impayés', N'Client Démo', N'0600000099', N'demo.impayes@credit360.ma', N'Casablanca', N'Salarié', ?)",
                    advisorId);
            clientId = jdbc.queryForObject("SELECT id FROM dbo.clients WHERE national_id = N'DEMO-IMP-01'", Long.class);
        }

        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        List<DemoCase> cases = List.of(
                new DemoCase("D-DEMO-015", "CRD-DEMO-015", 15, new BigDecimal("60000.00"), new BigDecimal("1000.00"), new BigDecimal("275.00")),
                new DemoCase("D-DEMO-045", "CRD-DEMO-045", 45, new BigDecimal("80000.00"), new BigDecimal("1500.00"), new BigDecimal("366.67")),
                new DemoCase("D-DEMO-075", "CRD-DEMO-075", 75, new BigDecimal("100000.00"), new BigDecimal("2000.00"), new BigDecimal("458.33")),
                new DemoCase("D-DEMO-100", "CRD-DEMO-100", 100, new BigDecimal("120000.00"), new BigDecimal("2500.00"), new BigDecimal("550.00"))
        );

        for (DemoCase c : cases) {
            jdbc.update(
                    "INSERT dbo.credit_applications(reference, client_id, product_code, product_label_snapshot, product_family_snapshot, requested_amount, duration_months, annual_rate_snapshot, min_amount_snapshot, max_amount_snapshot, min_duration_months_snapshot, max_duration_months_snapshot, product_version_snapshot, monthly_income, monthly_charges, status_code, created_by_user_id, created_at, updated_at) "
                            + "VALUES (?, ?, ?, N'Crédit démo', N'CONSOMMATION', ?, 12, 5.500000, 10000.00, 500000.00, 6, 84, 1, 15000.00, 1000.00, N'MIS_EN_PLACE', ?, SYSUTCDATETIME(), SYSUTCDATETIME())",
                    c.appRef(), clientId, productCode, c.principal(), advisorId);
            Long appId = jdbc.queryForObject("SELECT id FROM dbo.credit_applications WHERE reference = ?", Long.class, c.appRef());

            LocalDate firstDue = today.minusDays(c.daysOverdue());
            BigDecimal monthlyPayment = c.instPrincipal().add(c.instInterest());
            jdbc.update(
                    "INSERT dbo.credits(application_id, reference, principal_amount, outstanding_principal, monthly_payment, duration_months, annual_rate, disbursed_on, status_code) "
                            + "VALUES (?, ?, ?, ?, ?, 12, 5.500000, ?, N'ACTIF')",
                    appId, c.creditRef(), c.principal(), c.principal(), monthlyPayment, firstDue.minusDays(30));
            Long creditId = jdbc.queryForObject("SELECT id FROM dbo.credits WHERE reference = ?", Long.class, c.creditRef());

            jdbc.update(
                    "INSERT dbo.installments(credit_id, installment_number, due_date, principal_due, interest_due, status_code) "
                            + "VALUES (?, 1, ?, ?, ?, N'A_PAYER')",
                    creditId, firstDue, c.instPrincipal(), c.instInterest());
            jdbc.update(
                    "INSERT dbo.installments(credit_id, installment_number, due_date, principal_due, interest_due, status_code) "
                            + "VALUES (?, 2, ?, ?, ?, N'A_PAYER')",
                    creditId, today.plusDays(30), c.instPrincipal(), c.instInterest());
        }

        postDisbursementService.detectDelinquencies(today);
    }

    private record DemoCase(String appRef, String creditRef, int daysOverdue, BigDecimal principal,
            BigDecimal instPrincipal, BigDecimal instInterest) {}
}

