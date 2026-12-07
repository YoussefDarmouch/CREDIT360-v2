package ma.credit360.modules.client.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.time.LocalDate;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import ma.credit360.modules.client.ClientTestIds;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.client.api.dto.CreateClientRequest;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

/** Uses two independent service transactions to exercise the SQL Server CIN unique constraint under contention. */
@SpringBootTest
@ActiveProfiles("test")
class ClientConcurrentDuplicateIntegrationTest {
    @Autowired JdbcTemplate runtimeJdbc;
    @Autowired ClientService clients;
    @Autowired UserRepository users;
    @Autowired RoleRepository roles;
    @Autowired Flyway flyway;

    private String suffix;
    private String actorEmail;
    private String secondActorEmail;
    private Long actorId;
    private Long secondActorId;
    private String nationalId;

    @BeforeEach
    void createCommittedActorsInDedicatedDatabase() {
        assertThat(runtimeJdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
        suffix = ClientTestIds.randomSuffix();
        actorEmail = "client-race-a-" + suffix + "@example.invalid";
        secondActorEmail = "client-race-b-" + suffix + "@example.invalid";
        nationalId = ClientTestIds.nationalId("RACE-", suffix);
        RoleEntity role = roles.findById("CONSEILLER").orElseThrow();
        actorId = users.saveAndFlush(new UserEntity(actorEmail, "Race A", "integration-only-hash", role)).getId();
        secondActorId = users.saveAndFlush(new UserEntity(secondActorEmail, "Race B", "integration-only-hash", role)).getId();
    }

    @AfterEach
    void cleanupFixturesWithMigratorWithoutChangingRuntimeAuditRights() {
        JdbcTemplate migrator = new JdbcTemplate(flyway.getConfiguration().getDataSource());
        assertThat(migrator.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
        List<Long> ids = migrator.queryForList("SELECT id FROM dbo.users WHERE email IN (?,?)", Long.class,
                actorEmail, secondActorEmail);
        if (ids.isEmpty()) return;
        String marks = String.join(",", java.util.Collections.nCopies(ids.size(), "?"));
        Object[] params = ids.toArray();
        migrator.update("DELETE FROM dbo.audit_logs WHERE actor_user_id IN (" + marks + ") AND action_code LIKE N'CLIENT_%'", params);
        migrator.update("DELETE FROM dbo.clients WHERE created_by_user_id IN (" + marks + ")", params);
        migrator.update("DELETE FROM dbo.users WHERE id IN (" + marks + ")", params);
        migrator.update("DELETE FROM dbo.person WHERE professional_email IN (?,?)", actorEmail, secondActorEmail);
    }

    @Test
    void concurrentRequestsForSameNormalizedCinCreateAtMostOneClient() throws Exception {
        CyclicBarrier start = new CyclicBarrier(2);
        var pool = Executors.newFixedThreadPool(2);
        try {
            Callable<Boolean> createFirst = attempt(start, actorId);
            Callable<Boolean> createSecond = attempt(start, secondActorId);
            var first = pool.submit(createFirst);
            var second = pool.submit(createSecond);
            boolean firstCreated = first.get();
            boolean secondCreated = second.get();

            assertThat(List.of(firstCreated, secondCreated).stream().filter(Boolean::booleanValue).count()).isEqualTo(1);
            assertThat(runtimeJdbc.queryForObject("SELECT COUNT(*) FROM dbo.clients WHERE national_id_normalized=?",
                    Integer.class, nationalId.toUpperCase())).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }

    private Callable<Boolean> attempt(CyclicBarrier start, Long userId) {
        return () -> {
            start.await();
            try {
                clients.create(userId, new CreateClientRequest(nationalId.toLowerCase(), "Samira", "Test",
                        LocalDate.of(1988, 1, 1), null, null, "0600000000", null, "Casablanca", "Casablanca",
                        "Maroc", "INDEPENDANT", "Artisane"));
                return true;
            } catch (ClientException | org.springframework.dao.DataIntegrityViolationException conflict) {
                return false;
            }
        };
    }
}
