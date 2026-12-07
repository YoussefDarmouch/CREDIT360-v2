package ma.credit360.modules.client.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ma.credit360.modules.client.ClientTestIds;
import java.time.LocalDate;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.client.api.dto.CreateClientRequest;
import ma.credit360.modules.client.api.dto.UpdateClientRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class ClientIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired ClientService clients;
    @Autowired UserRepository users;
    @Autowired RoleRepository roles;

    private Long counselorA;
    private Long counselorB;
    private Long analyst;
    private String suffix;

    @BeforeEach
    void guardAndCreateActors() {
        assertThat(jdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
        suffix = ClientTestIds.randomSuffix();
        counselorA = createUser("CONSEILLER", "client-a-" + suffix + "@example.invalid", "Conseiller A");
        counselorB = createUser("CONSEILLER", "client-b-" + suffix + "@example.invalid", "Conseiller B");
        analyst = createUser("ANALYSTE", "client-analyst-" + suffix + "@example.invalid", "Analyste test");
    }

    @Test
    void createsUniqueClientAndAuditsWithoutRecordingPersonalValues() {
        var created = clients.create(counselorA, request(ClientTestIds.nationalId("CIN-", suffix)));

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.clients WHERE id=? AND created_by_user_id=?",
                Integer.class, created.id(), counselorA)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE actor_user_id=? "
                + "AND action_code=N'CLIENT_CREATED' AND entity_type=N'CLIENT' AND entity_reference=?",
                Integer.class, counselorA, created.id().toString())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT details_json FROM dbo.audit_logs WHERE actor_user_id=? "
                + "AND action_code=N'CLIENT_CREATED' AND entity_reference=?", String.class,
                counselorA, created.id().toString())).isEqualTo("{}");

        assertThatThrownBy(() -> clients.create(counselorA,
                request(" " + ClientTestIds.nationalId("cin-", suffix) + " ")))
                .isInstanceOfSatisfying(ClientException.class, error -> assertThat(error.getStatus().value()).isEqualTo(409));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.clients WHERE national_id_normalized=?",
                Integer.class, ClientTestIds.nationalId("CIN-", suffix))).isEqualTo(1);
    }

    @Test
    void advisorSearchFiltersScopeBeforePaginationAndOtherRolesMayReadTheSharedDirectory() {
        clients.create(counselorA, request(ClientTestIds.nationalId("A-", suffix)));
        clients.create(counselorB, request(ClientTestIds.nationalId("B-", suffix)));

        var advisorPage = clients.search(counselorA, true, null, 0, 1);
        var analystPage = clients.search(analyst, false, null, 0, 20);

        assertThat(advisorPage.getTotalElements()).isEqualTo(1);
        assertThat(advisorPage.getContent()).extracting(row -> row.nationalId())
                .containsExactly(ClientTestIds.nationalId("A-", suffix));
        assertThat(analystPage.getTotalElements()).isEqualTo(2);
    }

    @Test
    void advisorCanSeeClientCreatedByAnotherAdvisorWhenLinkedToOwnApplication() {
        var foreignClient = clients.create(counselorB, request(ClientTestIds.nationalId("LINK-", suffix)));
        jdbc.update("INSERT INTO dbo.credit_applications(reference,client_id,product_code,created_by_user_id,"
                + "requested_amount,duration_months,monthly_income,monthly_charges,status_code,product_label_snapshot,"
                + "product_family_snapshot,annual_rate_snapshot,min_amount_snapshot,max_amount_snapshot,"
                + "min_duration_months_snapshot,max_duration_months_snapshot,product_version_snapshot) "
                + "SELECT ?,?,p.product_code,?,10000,12,5000,0,N'A_COMPLETER',p.label,p.family_code,p.annual_rate,"
                + "p.min_amount,p.max_amount,p.min_duration_months,p.max_duration_months,p.version "
                + "FROM dbo.credit_products p WHERE p.product_code=N'DEMO_AUTO'",
                "CLIENT-" + suffix, foreignClient.id(), counselorA);

        assertThat(clients.get(counselorA, true, foreignClient.id()).id()).isEqualTo(foreignClient.id());
    }

    @Test
    void missingAndOutOfScopeDetailsAreIndistinguishable() {
        var foreignClient = clients.create(counselorB, request(ClientTestIds.nationalId("PRIVATE-", suffix)));

        assertThatThrownBy(() -> clients.get(counselorA, true, foreignClient.id()))
                .isInstanceOfSatisfying(ClientException.class, error -> assertThat(error.getStatus().value()).isEqualTo(404));
        assertThatThrownBy(() -> clients.get(counselorA, true, Long.MAX_VALUE))
                .isInstanceOfSatisfying(ClientException.class, error -> {
                    assertThat(error.getStatus().value()).isEqualTo(404);
                    assertThat(error.getCode()).isEqualTo("CLIENT_NOT_FOUND");
                });
    }

    @Test
    void updateUsesRowVersionPreservesIdentityAndAuditsTheChange() {
        var created = clients.create(counselorA, request(ClientTestIds.nationalId("UPDATE-", suffix)));

        var updated = clients.update(counselorA, true, created.id(), created.version(),
                updateRequest("0611111111", "Rabat"));

        assertThat(updated.version()).isNotEqualTo(created.version());
        assertThat(updated.nationalId()).isEqualTo(ClientTestIds.nationalId("UPDATE-", suffix));
        assertThat(updated.firstName()).isEqualTo("Prénom");
        assertThat(updated.lastName()).isEqualTo("Nom");
        assertThat(updated.phone()).isEqualTo("0611111111");
        assertThat(updated.email()).isNull();
        assertThat(updated.address()).isEqualTo("Rabat");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE actor_user_id=? "
                + "AND action_code=N'CLIENT_UPDATED' AND entity_reference=?", Integer.class,
                counselorA, created.id().toString())).isEqualTo(1);

        assertThatThrownBy(() -> clients.update(counselorA, true, created.id(), created.version(),
                updateRequest("0622222222", "Fès")))
                .isInstanceOfSatisfying(ClientException.class, error -> assertThat(error.getStatus().value()).isEqualTo(409));
    }

    @Test
    void readsLegacyClientWithNullEnrichmentAndAuditsBirthDateCompletion() {
        String nationalId = ClientTestIds.nationalId("OLD-", suffix);
        Long legacyId = jdbc.queryForObject("INSERT INTO dbo.clients(national_id,last_name,first_name,phone,email,address,profession,created_by_user_id) "
                + "OUTPUT INSERTED.id VALUES(?,?,?,?,?,?,?,?)", Long.class, nationalId, "Nom", "Prénom", "0600000000",
                null, "Casablanca", "Artisan", counselorA);

        var legacy = clients.get(counselorA, true, legacyId);
        assertThat(legacy.birthDate()).isNull();
        assertThat(legacy.maritalStatus()).isNull();
        assertThat(legacy.city()).isNull();
        assertThat(legacy.employmentStatus()).isNull();
        assertThat(legacy.profession()).isEqualTo("Artisan");

        var completed = clients.update(counselorA, true, legacyId, legacy.version(),
                new UpdateClientRequest("0600000000", null, "Casablanca", null, LocalDate.of(1980, 1, 1),
                        null, null, "Casablanca", "Maroc", "SANS_EMPLOI"));

        assertThat(completed.birthDate()).isEqualTo(LocalDate.of(1980, 1, 1));
        assertThat(completed.profession()).isEqualTo("Artisan");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE actor_user_id=? "
                + "AND action_code=N'CLIENT_BIRTH_DATE_COMPLETED' AND entity_reference=?", Integer.class,
                counselorA, legacyId.toString())).isEqualTo(1);
    }

    private Long createUser(String roleCode, String email, String fullName) {
        RoleEntity role = roles.findById(roleCode).orElseThrow();
        return users.saveAndFlush(new UserEntity(email, fullName, "integration-only-hash", role)).getId();
    }

    private CreateClientRequest request(String nationalId) {
        return new CreateClientRequest(nationalId, "Prénom", "Nom", LocalDate.of(1985, 5, 20), null, null,
                "0600000000", null, "Casablanca", "Casablanca", "Maroc", "INDEPENDANT", "Artisan");
    }

    private UpdateClientRequest updateRequest(String phone, String city) {
        return new UpdateClientRequest(phone, null, city, "Artisane", null, null, null, city, "Maroc", "INDEPENDANT");
    }
}
