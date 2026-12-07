package ma.credit360.modules.admin.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.sql.Connection;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import ma.credit360.modules.admin.api.dto.CreditProductDto;
import ma.credit360.modules.admin.api.dto.RequiredDocumentChangeRequest;
import ma.credit360.modules.admin.api.dto.UpdateCreditProductRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.core.io.ClassPathResource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.annotation.Rollback;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
@Rollback
class CreditCatalogIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired CreditCatalogService catalog;
    @Autowired Flyway flyway;
    @Autowired PasswordEncoder passwordEncoder;

    @BeforeEach
    void requiresTheDedicatedTestDatabase() {
        assertThat(jdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
    }

    @Test
    void demoCatalogContainsFourCoherentProductsAndSixteenRequirements() {
        List<CreditProductDto> products = catalog.activeProducts(null, null);
        assertThat(products).hasSize(4);
        assertThat(products).extracting(CreditProductDto::code)
                .containsExactlyInAnyOrder("DEMO_IMMOBILIER", "DEMO_CONSO", "DEMO_AUTO", "DEMO_PRO");
        assertThat(products).allSatisfy(product -> {
            assertThat(product.active()).isTrue();
            assertThat(product.version()).isEqualTo(1);
            assertThat(product.annualRate()).isPositive();
            assertThat(product.minAmount()).isLessThanOrEqualTo(product.maxAmount());
            assertThat(product.minDurationMonths()).isPositive();
            assertThat(product.minDurationMonths()).isLessThanOrEqualTo(product.maxDurationMonths());
        });
        assertDemoProduct(products, "DEMO_IMMOBILIER", "IMMOBILIER", "4.500000", "100000", "5000000", 60, 300);
        assertDemoProduct(products, "DEMO_CONSO", "CONSOMMATION", "6.000000", "5000", "200000", 6, 84);
        assertDemoProduct(products, "DEMO_AUTO", "AUTO", "5.500000", "10000", "800000", 12, 84);
        assertDemoProduct(products, "DEMO_PRO", "PROFESSIONNEL", "7.000000", "10000", "2000000", 12, 120);

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.required_documents WHERE product_code LIKE N'DEMO_%'", Integer.class))
                .isEqualTo(16);
        assertDocumentSet("DEMO_IMMOBILIER", List.of("Pièce d’identité", "Justificatif de revenus", "Justificatif du bien financé"),
                List.of("Compromis ou promesse de vente", "Justificatif d’apport"));
        assertDocumentSet("DEMO_CONSO", List.of("Pièce d’identité", "Justificatif de revenus"),
                List.of("Relevés bancaires"));
        assertDocumentSet("DEMO_AUTO", List.of("Pièce d’identité", "Justificatif de revenus", "Devis ou facture du véhicule"),
                List.of("Justificatif d’apport"));
        assertDocumentSet("DEMO_PRO", List.of("Pièce d’identité du représentant", "Justificatifs financiers de l’activité",
                "Description du financement"), List.of("Devis ou factures liés au projet"));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM (SELECT product_code,label FROM dbo.required_documents "
                + "WHERE product_code LIKE N'DEMO_%' GROUP BY product_code,label HAVING COUNT(*) > 1) duplicates", Integer.class))
                .isZero();
    }

    @Test
    void rerunningDemoSeedPreservesConfiguredAndRetiredCatalogRows() {
        try (Connection connection = flyway.getConfiguration().getDataSource().getConnection()) {
            connection.setAutoCommit(false);
            JdbcTemplate migratorJdbc = new JdbcTemplate(new SingleConnectionDataSource(connection, true));
            assertThat(migratorJdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
            Long retiredDocumentId = migratorJdbc.queryForObject("SELECT TOP (1) id FROM dbo.required_documents "
                    + "WHERE product_code=N'DEMO_AUTO' AND active=1 ORDER BY display_order", Long.class);
            migratorJdbc.update("UPDATE dbo.credit_products SET annual_rate=?, active=0, version=version+1 WHERE product_code=N'DEMO_AUTO'",
                    new BigDecimal("8.125000"));
            migratorJdbc.update("UPDATE dbo.required_documents SET active=0, label=N'Pièce retirée volontairement', version=version+1 WHERE id=?",
                    retiredDocumentId);
            ClassPathResource seed = new ClassPathResource("db/demo-migration/V011__seed_demo_credit_catalog.sql");
            String sql;
            try (var input = seed.getInputStream()) {
                sql = new String(input.readAllBytes(), StandardCharsets.UTF_8);
            }
            try (var statement = connection.createStatement()) {
                statement.execute(sql);
            }

            assertThat(migratorJdbc.queryForObject("SELECT annual_rate FROM dbo.credit_products WHERE product_code=N'DEMO_AUTO'", BigDecimal.class))
                    .isEqualByComparingTo("8.125000");
            assertThat(migratorJdbc.queryForObject("SELECT active FROM dbo.credit_products WHERE product_code=N'DEMO_AUTO'", Boolean.class))
                    .isFalse();
            assertThat(migratorJdbc.queryForObject("SELECT active FROM dbo.required_documents WHERE id=?", Boolean.class, retiredDocumentId))
                    .isFalse();
            assertThat(migratorJdbc.queryForObject("SELECT version FROM dbo.credit_products WHERE product_code=N'DEMO_AUTO'", Integer.class))
                    .isEqualTo(2);
            assertThat(migratorJdbc.queryForObject("SELECT label FROM dbo.required_documents WHERE id=?", String.class, retiredDocumentId))
                    .isEqualTo("Pièce retirée volontairement");
            assertThat(migratorJdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_products WHERE product_code LIKE N'DEMO_%'", Integer.class))
                    .isEqualTo(4);
            assertThat(migratorJdbc.queryForObject("SELECT COUNT(*) FROM dbo.required_documents WHERE product_code LIKE N'DEMO_%'", Integer.class))
                    .isEqualTo(16);
            connection.rollback();
        } catch (Exception exception) {
            throw new AssertionError("Échec du test de rejeu isolé sur credit360_test.", exception);
        }
    }

    private void assertDemoProduct(List<CreditProductDto> products, String code, String family, String annualRate,
            String minimum, String maximum, int minDuration, int maxDuration) {
        CreditProductDto product = products.stream().filter(p -> p.code().equals(code)).findFirst().orElseThrow();
        assertThat(product.familyCode()).isEqualTo(family);
        assertThat(product.annualRate()).isEqualByComparingTo(annualRate);
        assertThat(product.minAmount()).isEqualByComparingTo(minimum);
        assertThat(product.maxAmount()).isEqualByComparingTo(maximum);
        assertThat(product.minDurationMonths()).isEqualTo(minDuration);
        assertThat(product.maxDurationMonths()).isEqualTo(maxDuration);
    }

    private void assertDocumentSet(String code, List<String> requiredLabels, List<String> optionalLabels) {
        int required = requiredLabels.size();
        int optional = optionalLabels.size();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.required_documents WHERE product_code=? AND required=1", Integer.class, code))
                .isEqualTo(required);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.required_documents WHERE product_code=? AND required=0", Integer.class, code))
                .isEqualTo(optional);
        assertThat(jdbc.queryForList("SELECT display_order FROM dbo.required_documents WHERE product_code=? ORDER BY display_order", Integer.class, code))
                .containsExactlyElementsOf(java.util.stream.IntStream.range(0, required + optional).boxed().toList());
        assertThat(jdbc.queryForList("SELECT label FROM dbo.required_documents WHERE product_code=? AND required=1 ORDER BY display_order",
                String.class, code)).containsExactlyElementsOf(requiredLabels);
        assertThat(jdbc.queryForList("SELECT label FROM dbo.required_documents WHERE product_code=? AND required=0 ORDER BY display_order",
                String.class, code)).containsExactlyElementsOf(optionalLabels);
    }

    @Test
    void versionsCatalogChangesWithoutRewritingApplicationSnapshots() {
        String code = "T" + UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        jdbc.update("INSERT INTO dbo.credit_products(product_code,label,family_code,annual_rate,min_amount,max_amount,"
                + "min_duration_months,max_duration_months,active,version) VALUES(?,?,?,?,?,?,?,?,1,1)",
                code, "Produit de test", "AUTO", new BigDecimal("3.250000"), new BigDecimal("1000.00"),
                new BigDecimal("50000.00"), 12, 60);
        Long documentId = jdbc.queryForObject("INSERT INTO dbo.required_documents(product_code,label,required,display_order,active,version) "
                + "OUTPUT INSERTED.id VALUES(?,?,1,0,1,1)", Long.class, code, "Justificatif initial");
        String suffix = UUID.randomUUID().toString();
        String email = "catalog-" + suffix + "@example.test";
        Long personId = jdbc.queryForObject("INSERT INTO dbo.person(first_name,last_name,professional_registration,"
                + "professional_email,professional_function) OUTPUT INSERTED.id VALUES(?,?,?,?,?)", Long.class,
                "Test", "Catalogue", "CAT-" + suffix, email, "Conseiller");
        Long userId = jdbc.queryForObject("INSERT INTO dbo.users(person_id,email,full_name,password_hash,role_code) "
                + "OUTPUT INSERTED.id VALUES(?,?,?,?,N'CONSEILLER')", Long.class,
                personId, email, "Test Catalogue", passwordEncoder.encode(UUID.randomUUID().toString()));
        Long clientId = jdbc.queryForObject("INSERT INTO dbo.clients(national_id,last_name,first_name,phone,address,profession,created_by_user_id) "
                + "OUTPUT INSERTED.id VALUES(?,?,?,?,?,?,?)", Long.class,
                suffix, "Client", "Test", "0600000000", "Adresse de test", "Profession test", userId);
        Long applicationId = jdbc.queryForObject("INSERT INTO dbo.credit_applications(reference,client_id,product_code,created_by_user_id,"
                + "requested_amount,duration_months,monthly_income,monthly_charges,status_code,product_label_snapshot,"
                + "product_family_snapshot,annual_rate_snapshot,min_amount_snapshot,max_amount_snapshot,"
                + "min_duration_months_snapshot,max_duration_months_snapshot,product_version_snapshot) "
                + "OUTPUT INSERTED.id VALUES(?,?,?,?,?,?,?,?,N'A_COMPLETER',?,?,?,?,?,?,?,1)", Long.class,
                "APP-" + suffix, clientId, code, userId, new BigDecimal("10000"), 24, new BigDecimal("5000"),
                new BigDecimal("500"), "Produit de test", "AUTO", new BigDecimal("3.250000"),
                new BigDecimal("1000.00"), new BigDecimal("50000.00"), 12, 60);
        jdbc.update("INSERT INTO dbo.application_requirements(application_id,product_code,required_document_id,label_snapshot,required_snapshot) "
                + "VALUES(?,?,?,?,1)", applicationId, code, documentId, "Justificatif initial");

        catalog.updateProduct(null, code, new UpdateCreditProductRequest("Produit actualisé", "AUTO",
                new BigDecimal("4.125000"), new BigDecimal("1500.00"), new BigDecimal("60000.00"),
                12, 72, true, 1));
        catalog.changeRequiredDocuments(null, code, List.of(new RequiredDocumentChangeRequest(documentId,
                "Justificatif actualisé", false, 1, false, 1)));

        assertThat(jdbc.queryForObject("SELECT version FROM dbo.credit_products WHERE product_code=?", Integer.class, code)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT version FROM dbo.required_documents WHERE id=?", Integer.class, documentId)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT product_label_snapshot FROM dbo.credit_applications WHERE id=?", String.class, applicationId))
                .isEqualTo("Produit de test");
        assertThat(jdbc.queryForObject("SELECT annual_rate_snapshot FROM dbo.credit_applications WHERE id=?", BigDecimal.class, applicationId))
                .isEqualByComparingTo("3.250000");
        assertThat(jdbc.queryForObject("SELECT label_snapshot FROM dbo.application_requirements WHERE application_id=?", String.class, applicationId))
                .isEqualTo("Justificatif initial");
        assertThat(jdbc.queryForObject("SELECT required_snapshot FROM dbo.application_requirements WHERE application_id=?", Boolean.class, applicationId))
                .isTrue();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE action_code=? AND entity_reference=?",
                Integer.class, "ADMIN_CREDIT_PRODUCT_UPDATED", code)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE action_code=? AND entity_reference=?",
                Integer.class, "ADMIN_REQUIRED_DOCUMENT_UPDATED", documentId.toString())).isEqualTo(1);
    }
}
