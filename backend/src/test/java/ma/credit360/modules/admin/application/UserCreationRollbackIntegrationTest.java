package ma.credit360.modules.admin.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.UUID;
import ma.credit360.modules.admin.api.dto.CreateAdminUserRequest;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RolePermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.aop.support.AopUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

/** Proves the service proxy rolls back all state after restrictions have been flushed. */
@SpringBootTest(properties = "credit360.test.fail-after-user-permission-save=true")
@ActiveProfiles("test")
class UserCreationRollbackIntegrationTest {
    private static final String PASSWORD = "Integration-Only-Passphrase-2026!";

    @Autowired private JdbcTemplate jdbc;
    @Autowired private AdminService admin;
    @Autowired private UserRepository users;
    @Autowired private RoleRepository roles;
    @Autowired private RolePermissionRepository rolePermissions;
    @Autowired private PasswordEncoder passwordEncoder;

    private String actorEmail;
    private String targetEmail;
    private String registration;
    private Long actorId;

    @BeforeEach
    void guardAndCreateAuditActor() {
        assertThat(jdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
        String suffix = UUID.randomUUID().toString();
        actorEmail = "user-create-rollback-actor-" + suffix + "@example.invalid";
        targetEmail = "user-create-rollback-target-" + suffix + "@example.invalid";
        registration = "ROLLBACK-" + suffix;
        RoleEntity role = roles.findById("ADMINISTRATEUR").orElseThrow();
        actorId = users.saveAndFlush(new UserEntity(actorEmail, "Rollback Actor",
                passwordEncoder.encode(PASSWORD), role)).getId();
    }

    @AfterEach
    void removeIntegrationRows() {
        if (actorEmail == null) return;
        var ids = jdbc.queryForList("SELECT u.id FROM dbo.users u JOIN dbo.person p ON p.id=u.person_id "
                + "WHERE p.professional_email IN (?,?)", Long.class, actorEmail, targetEmail);
        if (ids.isEmpty()) return;
        String placeholders = String.join(",", java.util.Collections.nCopies(ids.size(), "?"));
        Object[] parameters = ids.toArray();
        jdbc.update("DELETE FROM dbo.sessions WHERE user_id IN (" + placeholders + ")", parameters);
        jdbc.update("DELETE FROM dbo.password_reset_tokens WHERE user_id IN (" + placeholders + ")", parameters);
        jdbc.update("DELETE FROM dbo.user_permissions WHERE user_id IN (" + placeholders + ") OR created_by IN ("
                + placeholders + ")", java.util.stream.Stream.concat(ids.stream(), ids.stream()).toArray());
        jdbc.update("DELETE FROM dbo.users WHERE id IN (" + placeholders + ")", parameters);
        jdbc.update("DELETE FROM dbo.person WHERE professional_email IN (?,?)", actorEmail, targetEmail);
    }

    @Test
    void failureAfterFlushedPersonUserAndDenialsRollsBackTheWholeServiceTransaction() {
        assertThat(AopUtils.isAopProxy(admin)).isTrue();
        String denied = rolePermissions.findActivePermissionCodes("ANALYSTE").get(0);
        CreateAdminUserRequest request = new CreateAdminUserRequest("Integration", "Rollback", registration,
                targetEmail, "0600000000", "Compte de test", "ANALYSTE", true, PASSWORD, List.of(denied));

        assertThatThrownBy(() -> admin.createUser(actorId, request))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Configured integration rollback probe");

        // These JDBC reads run after the proxied call has unwound and completed rollback.
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.person WHERE professional_email=?", Integer.class,
                targetEmail)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.users u JOIN dbo.person p ON p.id=u.person_id "
                + "WHERE p.professional_email=?", Integer.class, targetEmail)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.user_permissions up JOIN dbo.users u ON u.id=up.user_id "
                + "JOIN dbo.person p ON p.id=u.person_id WHERE p.professional_email=?", Integer.class,
                targetEmail)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE actor_user_id=? "
                + "AND action_code IN (N'ADMIN_USER_CREATED',N'ADMIN_USER_PERMISSIONS_UPDATED')", Integer.class,
                actorId)).isZero();
    }
}
