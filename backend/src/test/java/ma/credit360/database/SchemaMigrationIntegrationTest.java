package ma.credit360.database;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Set;
import java.util.UUID;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.stream.Collectors;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.test.context.ActiveProfiles;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.client.api.dto.CreateClientRequest;
import ma.credit360.modules.client.application.ClientService;
import org.springframework.orm.ObjectOptimisticLockingFailureException;

@SpringBootTest
@ActiveProfiles("test")
class SchemaMigrationIntegrationTest {
    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private Flyway flyway;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Autowired
    private UserRepository users;

    @Autowired
    private RoleRepository roles;

    @Autowired
    private ClientService clients;

    @BeforeEach
    void guardEveryTestAgainstTheDevelopmentDatabase() {
        assertThat(jdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
    }

    @Test
    void migratesAndValidatesOnlyTheDedicatedTestDatabase() {
        assertThat(jdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
        flyway.validate();
        assertThat(flyway.info().applied()).hasSizeGreaterThanOrEqualTo(21);
        assertThat(flyway.info().pending()).isEmpty();
        assertThat(flyway.info().applied()).allMatch(migration -> migration.getState().isApplied());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='dbo' "
                + "AND TABLE_NAME='clients' AND COLUMN_NAME IN ('birth_date','marital_status','dependents_count','city','country','employment_status')",
                Integer.class)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.check_constraints WHERE name IN "
                + "(N'CK_clients_marital_status',N'CK_clients_dependents_count',N'CK_clients_employment_status',N'CK_clients_profession_for_employment') "
                + "AND is_disabled=0 AND is_not_trusted=0", Integer.class)).isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='dbo' "
                + "AND TABLE_NAME='clients' AND COLUMN_NAME='profession' AND IS_NULLABLE='YES'", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='dbo' AND TABLE_NAME='users' AND COLUMN_NAME='must_change_password' AND IS_NULLABLE='NO'",
                Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM dbo.users WHERE person_id IS NULL", Integer.class)).isZero();
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM dbo.users u JOIN dbo.person p ON p.id=u.person_id WHERE u.email<>p.professional_email", Integer.class)).isZero();
    }

    @Test
    void v017InstallsAppendOnlyGuardsForContractsSignaturesAndStoredFiles() {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.triggers WHERE name IN "
                + "(N'TR_application_documents_append_only',N'TR_digital_signatures_append_only',N'TR_stored_files_append_only') "
                + "AND is_disabled=0 AND parent_class=1", Integer.class)).isEqualTo(3);
    }

    @Test
    void v018AndV019CreateEmptyInsuranceRateCatalogExplicitSettlementRowsAndAppendOnlyHistory() {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA=N'dbo' AND TABLE_NAME IN (N'credit_insurance_rate_catalog',N'credit_insurance_rate_history',N'top_up_settlement_allocations')",Integer.class)).isEqualTo(3);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_insurance_rate_catalog",Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.permissions WHERE permission_code=N'UC-070' AND active=1",Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.role_permissions WHERE role_code=N'ADMINISTRATEUR' AND permission_code=N'UC-070'",Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.triggers WHERE name IN (N'TR_credit_insurance_rate_catalog_history',N'TR_credit_insurance_rate_history_append_only') AND is_disabled=0",Integer.class)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.foreign_keys WHERE name IN (N'FK_credit_insurance_rate_catalog_actor',N'FK_credit_insurance_rate_history_actor',N'FK_top_up_settlement_allocations_request_credit',N'FK_top_up_settlement_allocations_installment_credit') AND is_disabled=0 AND is_not_trusted=0",Integer.class)).isEqualTo(4);
    }

    @Test
    void v020InstallsUniqueReadPermissionsAndStrictRoleMutationGrants() {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.permissions WHERE permission_code IN (N'UC-071',N'UC-072') AND active=1", Integer.class))
                .isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.role_permissions WHERE permission_code=N'UC-071'", Integer.class))
                .isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.role_permissions WHERE permission_code=N'UC-072'", Integer.class))
                .isEqualTo(3);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.role_permissions WHERE (role_code=N'RESPONSABLE' AND permission_code IN (N'UC-007',N'UC-009')) "
                + "OR (role_code IN (N'RESPONSABLE',N'ADMINISTRATEUR') AND permission_code IN (N'UC-011',N'UC-014',N'UC-015',N'UC-016',N'UC-018',N'UC-019',N'UC-026')) "
                + "OR (role_code=N'ADMINISTRATEUR' AND permission_code IN (N'UC-034',N'UC-035',N'UC-036')) "
                + "OR (role_code IN (N'ANALYSTE',N'RESPONSABLE') AND permission_code=N'UC-034') "
                + "OR (role_code=N'CONSEILLER' AND permission_code IN (N'UC-037',N'UC-046')) "
                + "OR permission_code IN (N'UC-031',N'UC-032')", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.permissions WHERE permission_code IN (N'UC-071',N'UC-072')", Integer.class))
                .as("new permission identifiers must be unique primary keys").isEqualTo(2);
    }

    @Test
    void v021AddsOptionalGuaranteeWorkflowAndRoleSpecificPermissionsWithoutProductRules() {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA=N'dbo' AND TABLE_NAME IN (N'application_guarantees',N'guarantee_assessments',N'guarantee_documents',N'decision_required_guarantees',N'guarantee_constitutions',N'guarantee_history')",Integer.class)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=N'dbo' AND TABLE_NAME=N'guarantee_assessments' AND COLUMN_NAME=N'evidence_file_id' AND IS_NULLABLE=N'NO'",Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.permissions WHERE permission_code BETWEEN N'UC-073' AND N'UC-078' AND active=1",Integer.class)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.role_permissions WHERE (role_code=N'CONSEILLER' AND permission_code IN(N'UC-073',N'UC-077')) OR (role_code=N'ANALYSTE' AND permission_code IN(N'UC-074',N'UC-075',N'UC-077')) OR (role_code=N'RESPONSABLE' AND permission_code IN(N'UC-074',N'UC-075',N'UC-076',N'UC-077',N'UC-078')) OR (role_code=N'ADMINISTRATEUR' AND permission_code IN(N'UC-074',N'UC-075',N'UC-077',N'UC-078'))",Integer.class)).isEqualTo(14);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_products WHERE product_code IN(N'DEMO_IMMOBILIER',N'DEMO_CONSO',N'DEMO_AUTO',N'DEMO_PRO')",Integer.class)).isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=N'dbo' AND TABLE_NAME=N'credit_products' AND COLUMN_NAME LIKE N'%guarantee%'",Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.foreign_keys WHERE name IN(N'FK_application_guarantees_application',N'FK_guarantee_assessments_guarantee',N'FK_decision_required_guarantees_decision',N'FK_guarantee_constitutions_file',N'FK_collaterals_application_guarantee',N'FK_release_requests_radiation_file') AND is_disabled=0 AND is_not_trusted=0",Integer.class)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.check_constraints WHERE name IN(N'CK_application_guarantees_type',N'CK_application_guarantees_status',N'CK_decision_required_guarantees_amount',N'CK_release_requests_radiation') AND is_disabled=0 AND is_not_trusted=0",Integer.class)).isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=N'dbo' AND ((TABLE_NAME=N'collaterals' AND COLUMN_NAME IN(N'application_guarantee_id',N'estimated_asset_value',N'secured_amount',N'registration_reference',N'registered_on',N'constitution_proof_file_id')) OR (TABLE_NAME=N'release_requests' AND COLUMN_NAME IN(N'trigger_source',N'radiation_status',N'radiation_reference',N'radiation_on',N'radiation_proof_file_id')))",Integer.class)).isEqualTo(11);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.indexes WHERE name=N'UX_collaterals_application_guarantee' AND is_unique=1 AND has_filter=1",Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.application_guarantees') AND name=N'row_version' AND system_type_id=189",Integer.class)).isEqualTo(1);
    }

    @Test
    void v015AddsOptionalClientAssociationAndHistoricalProductLabelAndSeedsDebtRatioParameter() {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='dbo' "
                + "AND TABLE_NAME='credit_simulations' AND COLUMN_NAME IN ('client_id','product_label_snapshot')",
                Integer.class)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.foreign_keys WHERE name=N'FK_credit_simulations_client' "
                + "AND is_disabled=0 AND is_not_trusted=0", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT value_text FROM dbo.system_parameters WHERE parameter_key=N'MAX_DEBT_RATIO_PERCENT' "
                + "AND active=1", String.class)).isNotBlank();
    }

    @Test
    void createsTheExpectedDomainTablesAndEnforcedRelations() {
        Set<String> tables = Set.of(
                "roles", "permissions", "role_permissions", "user_permissions", "users", "person", "sessions", "password_reset_tokens",
                "financial_authorizations", "system_parameters", "audit_logs", "clients", "credit_products",
                "required_documents", "credit_applications", "application_requirements", "credit_simulations",
                "stored_files", "submitted_documents", "application_analyses", "application_complements",
                "complement_requirements", "application_decisions", "application_status_history",
                "application_documents", "signature_challenges", "digital_signatures", "disbursement_operations",
                "credits", "installments", "repayments", "repayment_allocations", "collaterals",
                "delinquency_alerts", "collection_actions", "top_up_requests", "release_requests",
                "credit_insurances", "credit_insurance_rate_catalog", "credit_insurance_rate_history",
                "top_up_settlement_allocations", "notifications", "outbox_messages");
        Set<String> actual = jdbc.queryForList(
                        "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = 'dbo' AND TABLE_TYPE = 'BASE TABLE'",
                        String.class)
                .stream().filter(tables::contains).collect(Collectors.toSet());
        assertThat(actual).containsExactlyInAnyOrderElementsOf(tables);
        assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM sys.foreign_keys WHERE is_disabled = 0 AND is_not_trusted = 0",
                        Integer.class))
                .isGreaterThanOrEqualTo(50);
        assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM sys.check_constraints WHERE is_disabled = 0 AND is_not_trusted = 0",
                        Integer.class))
                .isGreaterThanOrEqualTo(35);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.key_constraints WHERE type = 'PK'", Integer.class))
                .isGreaterThanOrEqualTo(40);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.key_constraints WHERE type = 'UQ'", Integer.class))
                .isGreaterThan(10);
        assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM sys.columns c JOIN sys.types t ON t.user_type_id = c.user_type_id JOIN sys.tables tb ON tb.object_id = c.object_id WHERE tb.is_ms_shipped = 0 AND t.name IN ('float','real') AND (c.name LIKE '%amount%' OR c.name LIKE '%balance%' OR c.name LIKE '%rate%' OR c.name LIKE '%payment%' OR c.name LIKE '%principal%' OR c.name LIKE '%interest%' OR c.name LIKE '%premium%' OR c.name LIKE '%fee%' OR c.name LIKE '%charge%' OR c.name LIKE '%income%' OR c.name LIKE '%ratio%' OR c.name LIKE '%capacity%' OR c.name LIKE '%cost%' OR c.name LIKE '%outstanding%' OR c.name LIKE '%capital%' OR c.name LIKE '%financing%')",
                        Integer.class))
                .isZero();
    }

    @Test
    void v013CreatesDenyOnlyRestrictionsWithTrustedKeysAndGeneratedRowVersion() {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.foreign_keys WHERE name IN "
                + "(N'FK_user_permissions_user',N'FK_user_permissions_permission',N'FK_user_permissions_created_by') "
                + "AND is_disabled=0 AND is_not_trusted=0", Integer.class)).isEqualTo(3);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.key_constraints WHERE name="
                + "N'UQ_user_permissions_user_permission' AND type='UQ'", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.check_constraints WHERE name="
                + "N'CK_user_permissions_deny_only' AND is_disabled=0 AND is_not_trusted=0", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.user_permissions') "
                + "AND name=N'row_version' AND system_type_id=189 AND max_length=8 AND is_nullable=0", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.user_permissions') "
                + "AND name=N'IX_user_permissions_user' AND is_disabled=0", Integer.class)).isEqualTo(1);
    }

    @Test
    void v016EnablesOnlyPendingDecisionAndKeepsAdjournmentPermissionsInactive() {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.permissions WHERE permission_code=N'UC-031' AND active=0", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.permissions WHERE permission_code=N'UC-032' AND active=0", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT HAS_PERMS_BY_NAME(N'dbo.credit_applications',N'OBJECT',N'SELECT')", Integer.class))
                .as("runtime must retain read access to applications").isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT HAS_PERMS_BY_NAME(N'dbo.credit_applications',N'OBJECT',N'UPDATE')", Integer.class))
                .as("runtime must retain update access to applications").isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM sys.check_constraints WHERE name=N'CK_credit_applications_status' "
                + "AND parent_object_id=OBJECT_ID(N'dbo.credit_applications')", Integer.class))
                .as("runtime must see the status constraint metadata row").isEqualTo(1);

        String reference = "V16-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
        new TransactionTemplate(transactionManager).executeWithoutResult(transaction -> {
            Long counselorId = users.saveAndFlush(new UserEntity("v016-" + UUID.randomUUID() + "@example.test",
                    "V016 test", "integration-only-hash", roles.findById("CONSEILLER").orElseThrow())).getId();
            Long clientId = clients.create(counselorId, new CreateClientRequest("V016-" + UUID.randomUUID().toString().substring(0, 8),
                    "Test", "V016", LocalDate.of(1985, 1, 1), null, 0, "0600000000", null,
                    "Adresse test", "Casablanca", "Maroc", "INDEPENDANT", "Testeur")).id();
            assertThat(jdbc.update("INSERT dbo.credit_applications(reference,client_id,product_code,created_by_user_id,"
                    + "requested_amount,duration_months,monthly_income,monthly_charges,status_code,product_label_snapshot,"
                    + "product_family_snapshot,annual_rate_snapshot,min_amount_snapshot,max_amount_snapshot,"
                    + "min_duration_months_snapshot,max_duration_months_snapshot,product_version_snapshot) "
                    + "SELECT ?,?,product_code,?,10000,12,10000,0,N'EN_ATTENTE_DECISION',label,family_code,annual_rate,"
                    + "min_amount,max_amount,min_duration_months,max_duration_months,version "
                    + "FROM dbo.credit_products WHERE product_code=N'DEMO_AUTO' AND active=1",
                    reference, clientId, counselorId)).isEqualTo(1);
            assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.credit_applications WHERE reference=?",
                    String.class, reference)).isEqualTo("EN_ATTENTE_DECISION");
            assertThatThrownBy(() -> jdbc.update("UPDATE dbo.credit_applications SET status_code=N'AJOURNE' WHERE reference=?",
                    reference)).isInstanceOf(DataAccessException.class);
            assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.credit_applications WHERE reference=?",
                    String.class, reference)).isEqualTo("EN_ATTENTE_DECISION");
            transaction.setRollbackOnly();
        });
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_applications WHERE reference=?",
                Integer.class, reference)).isZero();
    }

    @Test
    void seedsFourRolesPermissionsAndDemonstrationLimitsInMad() {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.roles", Integer.class)).isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.permissions", Integer.class)).isEqualTo(78);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.permissions WHERE permission_code IN (N'UC-073',N'UC-074',N'UC-075',N'UC-076',N'UC-077',N'UC-078') AND active=1", Integer.class)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.role_permissions WHERE permission_code IN (N'UC-073',N'UC-074',N'UC-075',N'UC-076',N'UC-077',N'UC-078')", Integer.class)).isEqualTo(14);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.role_permissions WHERE (role_code=N'CONSEILLER' AND permission_code IN (N'UC-073',N'UC-077')) OR (role_code=N'ANALYSTE' AND permission_code IN (N'UC-074',N'UC-075',N'UC-077')) OR (role_code=N'RESPONSABLE' AND permission_code IN (N'UC-074',N'UC-075',N'UC-076',N'UC-077',N'UC-078')) OR (role_code=N'ADMINISTRATEUR' AND permission_code IN (N'UC-074',N'UC-075',N'UC-077',N'UC-078'))", Integer.class)).isEqualTo(14);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.role_permissions", Integer.class)).isGreaterThan(100);
        assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM dbo.financial_authorizations WHERE active = 1 AND currency_code = 'MAD'",
                        Integer.class))
                .isEqualTo(4);
        assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM dbo.role_permissions WHERE role_code = N'ANALYSTE' AND permission_code IN (N'UC-015',N'UC-016',N'UC-018',N'UC-019',N'UC-026')",
                        Integer.class))
                .isZero();
        assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM dbo.role_permissions WHERE permission_code = N'UC-032'",
                        Integer.class))
                .isZero();
        assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM dbo.permissions WHERE permission_code = N'UC-032' AND active = 0",
                        Integer.class))
                .isEqualTo(1);
        assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM dbo.permissions WHERE permission_code = N'UC-031' AND active = 0",
                        Integer.class))
                .isEqualTo(1);
        assertThat(jdbc.queryForObject(
                        "SELECT COUNT(*) FROM dbo.financial_authorizations WHERE (role_code = N'CONSEILLER' AND max_amount = 0 AND can_validate = 0) OR (role_code = N'ANALYSTE' AND max_amount = 500000) OR (role_code = N'RESPONSABLE' AND max_amount = 2000000) OR (role_code = N'ADMINISTRATEUR' AND max_amount = 999999999)",
                        Integer.class))
                .isEqualTo(4);
    }

    @Test
    void rejectsInvalidFinancialProductRangesAtTheDatabaseBoundary() {
        assertThatThrownBy(() -> jdbc.update(
                        "INSERT dbo.credit_products(product_code,label,family_code,annual_rate,min_amount,max_amount,min_duration_months,max_duration_months) VALUES (N'__invalid_test__',N'Invalid test row',N'TEST',1,200,100,1,12)"))
                .isInstanceOf(DataAccessException.class);
    }

    @Test
    void rejectsDuplicateKeysNullRequiredValuesAndOrphanReferences() {
        assertThatThrownBy(() -> jdbc.update(
                        "INSERT dbo.roles(role_code, display_name) VALUES (N'CONSEILLER',N'Duplicate test role')"))
                .isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.update(
                        "INSERT dbo.credit_products(product_code, family_code, annual_rate, min_amount, max_amount, min_duration_months, max_duration_months) VALUES (N'__null_test__',N'TEST',0,1,1,1,1)"))
                .isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.update(
                        "INSERT dbo.sessions(id,user_id,token_digest,expires_at) VALUES (NEWID(),-9223372036854775808,0x0000000000000000000000000000000000000000000000000000000000000000,DATEADD(MINUTE,5,SYSDATETIMEOFFSET()))"))
                .isInstanceOf(DataAccessException.class);
    }

    @Test
    void runtimeCannotMutateAuditOrFlywayHistoryAndCanAppendAudit() {
        assertEffectivePermission("dbo.audit_logs", "OBJECT", "SELECT", 1);
        assertEffectivePermission("dbo.audit_logs", "OBJECT", "INSERT", 1);
        if (hasSeparatedTestLogins()) {
            assertEffectivePermission("dbo.audit_logs", "OBJECT", "UPDATE", 0);
            assertEffectivePermission("dbo.audit_logs", "OBJECT", "DELETE", 0);
            for (String permission : Set.of("SELECT", "INSERT", "UPDATE", "DELETE")) {
                assertEffectivePermission("dbo.flyway_schema_history", "OBJECT", permission, 0);
            }
        }

        String action = "TEST_ROLLBACK_" + UUID.randomUUID();
        TransactionTemplate transaction = new TransactionTemplate(transactionManager);
        transaction.executeWithoutResult(status -> {
            jdbc.update("INSERT dbo.audit_logs(action_code, entity_type, entity_reference) VALUES (?,N'TEST',N'rollback')", action);
            status.setRollbackOnly();
        });
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE action_code = ?", Integer.class, action))
                .isZero();
    }

    @Test
    void runtimeCannotManageSchemaWhileFlywayMigratorRetainsRequiredPrivileges() {
        if (hasSeparatedTestLogins()) {
            assertThat(jdbc.queryForObject("SELECT SUSER_SNAME()", String.class))
                    .isEqualToIgnoringCase(System.getenv("CREDIT360_TEST_DB_USERNAME"));
            assertThat(jdbc.queryForObject(
                    "SELECT HAS_PERMS_BY_NAME(DB_NAME(),N'DATABASE',N'CREATE TABLE')", Integer.class)).isZero();
            assertThat(jdbc.queryForObject(
                    "SELECT HAS_PERMS_BY_NAME(DB_NAME(),N'DATABASE',N'ALTER ANY SCHEMA')", Integer.class)).isZero();
            assertThat(jdbc.queryForObject("SELECT HAS_PERMS_BY_NAME(N'dbo',N'SCHEMA',N'ALTER')", Integer.class)).isZero();
            assertThat(jdbc.queryForObject("SELECT IS_MEMBER(N'db_owner')", Integer.class)).isZero();
            assertThat(jdbc.queryForObject("SELECT IS_MEMBER(N'db_ddladmin')", Integer.class)).isZero();
        } else {
            assertThat(jdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
            assertThat(jdbc.queryForObject("SELECT SUSER_SNAME()", String.class)).isNotBlank();
        }

        JdbcTemplate migrator = new JdbcTemplate(flyway.getConfiguration().getDataSource());
        assertThat(migrator.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
        if (hasSeparatedTestLogins()) {
            assertThat(migrator.queryForObject("SELECT SUSER_SNAME()", String.class))
                    .isEqualToIgnoringCase(System.getenv("CREDIT360_TEST_FLYWAY_DB_USERNAME"));
            assertThat(migrator.queryForObject("SELECT IS_MEMBER(N'db_owner')", Integer.class)).isZero();
            assertThat(migrator.queryForObject("SELECT IS_MEMBER(N'db_ddladmin')", Integer.class)).isZero();
        }
        assertThat(migrator.queryForObject(
                "SELECT HAS_PERMS_BY_NAME(DB_NAME(),N'DATABASE',N'CREATE TABLE')", Integer.class)).isEqualTo(1);
        assertThat(migrator.queryForObject("SELECT HAS_PERMS_BY_NAME(N'dbo',N'SCHEMA',N'ALTER')", Integer.class))
                .isEqualTo(1);
        assertThat(migrator.queryForObject(
                "SELECT HAS_PERMS_BY_NAME(N'dbo.flyway_schema_history',N'OBJECT',N'INSERT')", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void testRuntimeAndMigratorCannotAccessTheDevelopmentDatabase() {
        assertThat(jdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
        JdbcTemplate migrator = new JdbcTemplate(flyway.getConfiguration().getDataSource());
        assertThat(migrator.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
        if (hasSeparatedTestLogins()) {
            assertThat(jdbc.queryForObject("SELECT HAS_DBACCESS(N'credit360_db')", Integer.class)).isZero();
            assertThat(migrator.queryForObject("SELECT HAS_DBACCESS(N'credit360_db')", Integer.class)).isZero();
        }
    }

    private static boolean hasSeparatedTestLogins() {
        String runtime = System.getenv("CREDIT360_TEST_DB_USERNAME");
        String migrator = System.getenv("CREDIT360_TEST_FLYWAY_DB_USERNAME");
        return runtime != null && !runtime.isBlank() && migrator != null && !migrator.isBlank()
                && !runtime.equalsIgnoreCase(migrator);
    }

    @Test
    void rollsBackRuntimeWritesWithoutLeavingRowsBehind() {
        String key = "__rollback_probe__" + UUID.randomUUID();
        TransactionTemplate transaction = new TransactionTemplate(transactionManager);
        transaction.executeWithoutResult(status -> {
            jdbc.update("INSERT dbo.system_parameters(parameter_key,value_type,value_text,description) VALUES (?,N'STRING',N'temp',N'rollback test')", key);
            status.setRollbackOnly();
        });
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM dbo.system_parameters WHERE parameter_key = ?", Integer.class, key)).isZero();
    }

    @Test
    void personIdentityIsUniqueAndLinkedOneToOneWithoutChangingUserIds() {
        TransactionTemplate transaction = new TransactionTemplate(transactionManager);
        transaction.executeWithoutResult(status -> {
            var role = roles.findById("CONSEILLER").orElseThrow();
            String suffix = UUID.randomUUID().toString();
            var person = new ma.credit360.modules.auth.infrastructure.persistence.entity.PersonEntity(
                    "Test", "Personne", "MAT-" + suffix, "person-" + suffix + "@example.test", null, "Conseiller");
            var user = users.saveAndFlush(new UserEntity(person, "test-only-hash", role));
            assertThat(user.getId()).isNotNull();
            assertThat(user.getPerson().getId()).isNotNull();
            assertThat(jdbc.queryForObject("SELECT person_id FROM dbo.users WHERE id=?", Long.class, user.getId()))
                    .isEqualTo(person.getId());
            assertThatThrownBy(() -> jdbc.update(
                    "INSERT dbo.person(professional_email,professional_registration) VALUES (?,?)",
                    "other-" + suffix + "@example.test", "MAT-" + suffix)).isInstanceOf(DataAccessException.class);
            assertThatThrownBy(() -> jdbc.update(
                    "INSERT dbo.person(professional_email) VALUES (?)", person.getProfessionalEmail()))
                    .isInstanceOf(DataAccessException.class);
            status.setRollbackOnly();
        });
    }

    @Test
    void personRowVersionRenewsOnProfessionalIdentityUpdate() {
        TransactionTemplate transaction = new TransactionTemplate(transactionManager);
        transaction.executeWithoutResult(status -> {
            var role = roles.findById("CONSEILLER").orElseThrow();
            String email = "person-version-" + UUID.randomUUID() + "@example.test";
            var user = users.saveAndFlush(new UserEntity(new ma.credit360.modules.auth.infrastructure.persistence.entity.PersonEntity(
                    "Test", "Personne", "MAT-" + UUID.randomUUID(), email, null, "Conseiller"), "test-only-hash", role));
            byte[] first = user.getPerson().getRowVersion();
            assertThat(first).hasSize(8);
            user.updateProfessionalIdentity("Test", "Personne", user.getPerson().getProfessionalRegistration(),
                    email, null, "Analyste", role, true, OffsetDateTime.now(ZoneOffset.UTC));
            users.saveAndFlush(user);
            assertThat(user.getPerson().getRowVersion()).hasSize(8).isNotEqualTo(first);
            status.setRollbackOnly();
        });
    }

    @Test
    void individualPermissionTableEnforcesDenyOnlyAndOneRestrictionPerUserPermission() {
        TransactionTemplate transaction = new TransactionTemplate(transactionManager);
        transaction.executeWithoutResult(status -> {
            var role = roles.findById("CONSEILLER").orElseThrow();
            String email = "deny-" + UUID.randomUUID() + "@example.test";
            UserEntity user = users.saveAndFlush(new UserEntity(email, "Compte test restrictions", "test-only-hash", role));
            jdbc.update("INSERT dbo.user_permissions(user_id,permission_code,effect,created_by) VALUES (?,N'UC-005',N'DENY',?)",
                    user.getId(), user.getId());
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.user_permissions WHERE user_id=? AND permission_code=N'UC-005'",
                    Integer.class, user.getId())).isEqualTo(1);
            assertThatThrownBy(() -> jdbc.update(
                    "INSERT dbo.user_permissions(user_id,permission_code,effect,created_by) VALUES (?,N'UC-005',N'DENY',?)",
                    user.getId(), user.getId())).isInstanceOf(DataAccessException.class);
            assertThatThrownBy(() -> jdbc.update(
                    "INSERT dbo.user_permissions(user_id,permission_code,effect,created_by) VALUES (?,N'UC-006',N'ALLOW',?)",
                    user.getId(), user.getId())).isInstanceOf(DataAccessException.class);
            status.setRollbackOnly();
        });
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM sys.check_constraints WHERE name=N'CK_user_permissions_deny_only' "
                        + "AND is_disabled=0 AND is_not_trusted=0", Integer.class)).isEqualTo(1);
    }

    @Test
    void hibernateReadsTheDatabaseGeneratedRowVersionAfterAnUpdate() {
        TransactionTemplate transaction = new TransactionTemplate(transactionManager);
        transaction.executeWithoutResult(status -> {
            var role = roles.findById("CONSEILLER").orElseThrow();
            String email = "rowversion-" + UUID.randomUUID() + "@example.test";
            UserEntity user = users.saveAndFlush(new UserEntity(email, "Rowversion test", "test-only-hash", role));
            byte[] insertedVersion = user.getRowVersion();
            assertThat(insertedVersion).hasSize(8);

            user.updateAdministration(email, "Rowversion test updated", role, true,
                    OffsetDateTime.now(ZoneOffset.UTC));
            users.saveAndFlush(user);

            assertThat(user.getRowVersion()).hasSize(8).isNotEqualTo(insertedVersion);
            status.setRollbackOnly();
        });
    }

    @Test
    void rejectsAFlushWhenTheDatabaseRowVersionChangedSinceTheEntityWasRead() {
        TransactionTemplate transaction = new TransactionTemplate(transactionManager);
        transaction.executeWithoutResult(status -> {
            var role = roles.findById("CONSEILLER").orElseThrow();
            String email = "rowversion-conflict-" + UUID.randomUUID() + "@example.test";
            UserEntity user = users.saveAndFlush(new UserEntity(email, "Rowversion conflict", "test-only-hash", role));

            jdbc.update("UPDATE dbo.users SET full_name = full_name WHERE id = ?", user.getId());
            user.updateAdministration(email, "Stale update", role, true, OffsetDateTime.now(ZoneOffset.UTC));

            assertThatThrownBy(() -> users.saveAndFlush(user))
                    .isInstanceOf(ObjectOptimisticLockingFailureException.class);
            status.setRollbackOnly();
        });
    }

    private void assertEffectivePermission(String securable, String securableClass, String permission, int expected) {
        assertThat(jdbc.queryForObject(
                "SELECT ISNULL(HAS_PERMS_BY_NAME(?, ?, ?),0)", Integer.class,
                securable, securableClass, permission)).isEqualTo(expected);
    }
}
