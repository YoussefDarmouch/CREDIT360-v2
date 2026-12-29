package ma.credit360.modules.credit.application;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds an isolated development-only credit recharge scenario:
 * - Demo client DEMO-RCH-01
 * - Active credit CRD-DEMO-RCH-1 (50 000,00 MAD)
 * - Signed, undisbursed application D-DEMO-RCH-2 (100 000,00 MAD) for the same client
 */
@Component
@Profile("dev")
public class DemoTopUpSeeder implements ApplicationRunner {
    private final JdbcTemplate jdbc;

    public DemoTopUpSeeder(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Integer existing = jdbc.queryForObject(
                "SELECT COUNT(*) FROM dbo.credits WHERE reference = N'CRD-DEMO-RCH-1'",
                Integer.class);
        if (existing != null && existing > 0) {
            seedBwTopUpApplication();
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
                "SELECT TOP (1) id FROM dbo.clients WHERE national_id = N'DEMO-RCH-01'",
                rs -> rs.next() ? rs.getLong(1) : null);
        if (clientId == null) {
            jdbc.update(
                    "INSERT dbo.clients(national_id, last_name, first_name, phone, email, address, profession, created_by_user_id) "
                            + "VALUES (N'DEMO-RCH-01', N'Recharge', N'Client Démo', N'0600000088', N'demo.recharge@credit360.ma', N'Casablanca', N'Ingénieur', ?)",
                    advisorId);
            clientId = jdbc.queryForObject("SELECT id FROM dbo.clients WHERE national_id = N'DEMO-RCH-01'", Long.class);
        }

        LocalDate today = LocalDate.now(ZoneOffset.UTC);

        // 1. Existing active credit CRD-DEMO-RCH-1 (50 000,00 MAD)
        jdbc.update(
                "INSERT dbo.credit_applications(reference, client_id, product_code, product_label_snapshot, product_family_snapshot, requested_amount, duration_months, annual_rate_snapshot, min_amount_snapshot, max_amount_snapshot, min_duration_months_snapshot, max_duration_months_snapshot, product_version_snapshot, monthly_income, monthly_charges, status_code, created_by_user_id, created_at, updated_at) "
                        + "VALUES (N'D-DEMO-RCH-1', ?, ?, N'Crédit démo', N'CONSOMMATION', 50000.00, 12, 5.500000, 10000.00, 500000.00, 6, 84, 1, 20000.00, 1000.00, N'MIS_EN_PLACE', ?, SYSUTCDATETIME(), SYSUTCDATETIME())",
                clientId, productCode, advisorId);
        Long app1Id = jdbc.queryForObject("SELECT id FROM dbo.credit_applications WHERE reference = N'D-DEMO-RCH-1'", Long.class);

        jdbc.update(
                "INSERT dbo.credits(application_id, reference, principal_amount, outstanding_principal, monthly_payment, duration_months, annual_rate, disbursed_on, status_code) "
                        + "VALUES (?, N'CRD-DEMO-RCH-1', 50000.00, 50000.00, 25229.17, 12, 5.500000, ?, N'ACTIF')",
                app1Id, today.minusDays(30));
        Long creditId = jdbc.queryForObject("SELECT id FROM dbo.credits WHERE reference = N'CRD-DEMO-RCH-1'", Long.class);

        jdbc.update(
                "INSERT dbo.installments(credit_id, installment_number, due_date, principal_due, interest_due, status_code) "
                        + "VALUES (?, 1, ?, 25000.00, 229.17, N'A_PAYER')",
                creditId, today.plusDays(30));
        jdbc.update(
                "INSERT dbo.installments(credit_id, installment_number, due_date, principal_due, interest_due, status_code) "
                        + "VALUES (?, 2, ?, 25000.00, 229.17, N'A_PAYER')",
                creditId, today.plusDays(60));

        // 2. Second signed, undisbursed application D-DEMO-RCH-2 (100 000,00 MAD)
        jdbc.update(
                "INSERT dbo.credit_applications(reference, client_id, product_code, product_label_snapshot, product_family_snapshot, requested_amount, duration_months, annual_rate_snapshot, min_amount_snapshot, max_amount_snapshot, min_duration_months_snapshot, max_duration_months_snapshot, product_version_snapshot, monthly_income, monthly_charges, status_code, created_by_user_id, created_at, updated_at) "
                        + "VALUES (N'D-DEMO-RCH-2', ?, ?, N'Crédit démo', N'CONSOMMATION', 100000.00, 24, 5.500000, 10000.00, 500000.00, 6, 84, 1, 20000.00, 1000.00, N'SIGNE', ?, SYSUTCDATETIME(), SYSUTCDATETIME())",
                clientId, productCode, advisorId);

        seedBwTopUpApplication();
    }

    private void seedBwTopUpApplication() {
        Long advisorId = jdbc.query(
                "SELECT TOP (1) id FROM dbo.users WHERE email = N'conseiller@credit360.ma'",
                rs -> rs.next() ? rs.getLong(1) : null);
        String productCode = jdbc.query(
                "SELECT TOP (1) product_code FROM dbo.credit_products WHERE active = 1 ORDER BY product_code",
                rs -> rs.next() ? rs.getString(1) : null);
        if (advisorId == null || productCode == null) {
            return;
        }
        Long bwClientId = jdbc.query(
                "SELECT TOP (1) id FROM dbo.clients WHERE national_id = N'BW0000'",
                rs -> rs.next() ? rs.getLong(1) : null);
        Integer bwExists = jdbc.queryForObject(
                "SELECT COUNT(*) FROM dbo.credit_applications WHERE reference = N'D-DEMO-BW-RCH'",
                Integer.class);
        if (bwClientId != null && (bwExists == null || bwExists == 0)) {
            jdbc.update(
                    "INSERT dbo.credit_applications(reference, client_id, product_code, product_label_snapshot, product_family_snapshot, requested_amount, duration_months, annual_rate_snapshot, min_amount_snapshot, max_amount_snapshot, min_duration_months_snapshot, max_duration_months_snapshot, product_version_snapshot, monthly_income, monthly_charges, status_code, created_by_user_id, created_at, updated_at) "
                            + "VALUES (N'D-DEMO-BW-RCH', ?, ?, N'Crédit démo', N'CONSOMMATION', 120000.00, 60, 5.500000, 10000.00, 500000.00, 6, 84, 1, 20000.00, 1000.00, N'SIGNE', ?, SYSUTCDATETIME(), SYSUTCDATETIME())",
                    bwClientId, productCode, advisorId);
        }
        Integer bw2Exists = jdbc.queryForObject(
                "SELECT COUNT(*) FROM dbo.credit_applications WHERE reference = N'D-DEMO-BW-RCH-2'",
                Integer.class);
        if (bwClientId != null && (bw2Exists == null || bw2Exists == 0)) {
            jdbc.update(
                    "INSERT dbo.credit_applications(reference, client_id, product_code, product_label_snapshot, product_family_snapshot, requested_amount, duration_months, annual_rate_snapshot, min_amount_snapshot, max_amount_snapshot, min_duration_months_snapshot, max_duration_months_snapshot, product_version_snapshot, monthly_income, monthly_charges, status_code, created_by_user_id, created_at, updated_at) "
                            + "VALUES (N'D-DEMO-BW-RCH-2', ?, ?, N'Crédit démo', N'CONSOMMATION', 120000.00, 60, 5.500000, 10000.00, 500000.00, 6, 84, 1, 20000.00, 1000.00, N'SIGNE', ?, SYSUTCDATETIME(), SYSUTCDATETIME())",
                    bwClientId, productCode, advisorId);
        }
        Long bw2Id = jdbc.query(
                "SELECT TOP (1) id FROM dbo.credit_applications WHERE reference = N'D-DEMO-BW-RCH-2'",
                rs -> rs.next() ? rs.getLong(1) : null);
        if (bw2Id != null) {
            Integer hasDecision = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM dbo.application_decisions WHERE application_id = ? AND decision_type = N'VALIDATION'",
                    Integer.class, bw2Id);
            if (hasDecision == null || hasDecision == 0) {
                Long deciderId = jdbc.query(
                        "SELECT TOP (1) id FROM dbo.users WHERE email = N'responsable@credit360.ma'",
                        rs -> rs.next() ? rs.getLong(1) : advisorId);
                Long analysisId = jdbc.queryForObject(
                        "INSERT dbo.application_analyses(application_id, analyst_user_id, revision_number, debt_ratio, estimated_monthly_payment, repayment_capacity, eligible, completed) "
                                + "OUTPUT INSERTED.id VALUES (?, ?, 1, 16.460000, 2292.14, 19000.00, 1, 1)",
                        Long.class, bw2Id, deciderId);
                jdbc.update(
                        "INSERT dbo.application_decisions(application_id, application_creator_user_id, analysis_id, decided_by_user_id, decision_type, reason, approved_amount, approved_duration_months, approved_annual_rate, authorization_snapshot_amount) "
                                + "VALUES (?, ?, ?, ?, N'VALIDATION', N'Décision démo recharge', 120000.00, 60, 5.500000, 2000000.00)",
                        bw2Id, advisorId, analysisId, deciderId);
            }
            Integer hasDoc = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM dbo.application_documents WHERE application_id = ? AND document_type = N'CONTRAT'",
                    Integer.class, bw2Id);
            if (hasDoc == null || hasDoc == 0) {
                String existingFileId = jdbc.query(
                        "SELECT TOP (1) id FROM dbo.stored_files",
                        rs -> rs.next() ? rs.getString(1) : null);
                if (existingFileId != null) {
                    Long docId = jdbc.queryForObject(
                            "INSERT dbo.application_documents(application_id, file_id, document_type, revision_number, content_sha256, generated_at) "
                                    + "OUTPUT INSERTED.id VALUES (?, ?, N'CONTRAT', 1, HASHBYTES('SHA2_256', 'DEMO-BW-RCH-2'), SYSUTCDATETIME())",
                            Long.class, bw2Id, existingFileId);
                    for (String signer : new String[] { "CONSEILLER", "CLIENT", "RESPONSABLE" }) {
                        String chId = java.util.UUID.randomUUID().toString();
                        Long uid = "CLIENT".equals(signer) ? null : advisorId;
                        Long cid = "CLIENT".equals(signer) ? bwClientId : null;
                        jdbc.update(
                                "INSERT dbo.signature_challenges(id, document_id, signer_type, user_id, client_id, otp_digest, expires_at, consumed_at) "
                                        + "VALUES (?, ?, ?, ?, ?, HASHBYTES('SHA2_256', '000000'), DATEADD(minute, 15, SYSUTCDATETIME()), SYSUTCDATETIME())",
                                chId, docId, signer, uid, cid);
                        jdbc.update(
                                "INSERT dbo.digital_signatures(document_id, challenge_id, signer_type, user_id, client_id, signed_at, document_sha256) "
                                        + "VALUES (?, ?, ?, ?, ?, SYSUTCDATETIME(), HASHBYTES('SHA2_256', 'DEMO-BW-RCH-2'))",
                                docId, chId, signer, uid, cid);
                    }
                }
            }
        }
    }
}

