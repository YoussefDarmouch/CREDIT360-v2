package ma.credit360.modules.admin.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import ma.credit360.modules.admin.api.dto.CreateAdminUserRequest;
import ma.credit360.modules.admin.api.dto.UpdateAdminUserRequest;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.PermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RolePermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.annotation.Transactional;

/** SQL Server integration coverage for atomic administrator-created Person/User/denial state. */
@SpringBootTest
@ActiveProfiles("test")
class UserCreationPermissionsIntegrationTest {
    private static final String PASSWORD = "Integration-Only-Passphrase-2026!";

    @Autowired private JdbcTemplate jdbc;
    @Autowired private AdminService admin;
    @Autowired private UserRepository users;
    @Autowired private RoleRepository roles;
    @Autowired private RolePermissionRepository rolePermissions;
    @Autowired private PermissionRepository permissions;
    @Autowired private PasswordEncoder passwordEncoder;

    private String actorEmail;
    private String targetEmail;
    private String registration;
    private Long actorId;

    @BeforeEach
    void guardAndCreateAuditActor() {
        assertThat(jdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
        String suffix = UUID.randomUUID().toString();
        actorEmail = "user-create-actor-" + suffix + "@example.invalid";
        targetEmail = "user-create-target-" + suffix + "@example.invalid";
        registration = "TEST-" + suffix;
        RoleEntity adminRole = roles.findById("ADMINISTRATEUR").orElseThrow();
        actorId = users.saveAndFlush(new UserEntity(actorEmail, "Integration Actor",
                passwordEncoder.encode(PASSWORD), adminRole)).getId();
    }

    @AfterEach
    void cleanCommittedActorAfterNonTransactionalRejectionTests() {
        // Successful cases run in a test transaction and are rolled back by Spring.
        // Rejection cases deliberately run without one, so they can verify the service
        // proxy's rollback before cleanup and must remove their committed actor fixture.
        if (actorId == null || TransactionSynchronizationManager.isActualTransactionActive()) return;
        jdbc.update("DELETE FROM dbo.user_permissions WHERE user_id=? OR created_by=?", actorId, actorId);
        jdbc.update("DELETE FROM dbo.sessions WHERE user_id=?", actorId);
        jdbc.update("DELETE FROM dbo.password_reset_tokens WHERE user_id=?", actorId);
        jdbc.update("DELETE FROM dbo.users WHERE id=?", actorId);
        jdbc.update("DELETE FROM dbo.person WHERE professional_email=?", actorEmail);
    }

    @Test
    @Transactional
    void createsPersonUserDenialAndSuccessAuditInOneRequest() {
        String denied = rolePermissions.findActivePermissionCodes("ANALYSTE").get(0);

        var created = admin.createUser(actorId, request("ANALYSTE", List.of(denied)));

        assertThat(created.email()).isEqualTo(targetEmail);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.person WHERE professional_email=?", Integer.class,
                targetEmail)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.users u JOIN dbo.person p ON p.id=u.person_id "
                + "WHERE p.professional_email=? AND u.role_code=N'ANALYSTE'", Integer.class, targetEmail)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.user_permissions up JOIN dbo.users u ON u.id=up.user_id "
                + "JOIN dbo.person p ON p.id=u.person_id WHERE p.professional_email=? AND up.permission_code=? "
                + "AND up.effect=N'DENY' AND up.created_by=?", Integer.class, targetEmail, denied, actorId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE actor_user_id=? "
                + "AND action_code=N'ADMIN_USER_CREATED' AND entity_reference=?", Integer.class,
                actorId, created.id().toString())).isEqualTo(1);
    }

    @Test
    @Transactional
    void createsPersonAndUserWithoutIndividualRestrictions() {
        var created = admin.createUser(actorId, request("ANALYSTE", List.of()));

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.users u JOIN dbo.person p ON p.id=u.person_id "
                + "WHERE p.professional_email=?", Integer.class, targetEmail)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.user_permissions up JOIN dbo.users u ON u.id=up.user_id "
                + "JOIN dbo.person p ON p.id=u.person_id WHERE p.professional_email=?", Integer.class, targetEmail)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE actor_user_id=? "
                + "AND action_code=N'ADMIN_USER_CREATED' AND entity_reference=?", Integer.class,
                actorId, created.id().toString())).isEqualTo(1);
    }

    @Test
    void rejectsPermissionNotInheritedFromRequestedRoleWithoutPartialRows() {
        Set<String> inherited = Set.copyOf(rolePermissions.findActivePermissionCodes("ANALYSTE"));
        String outside = permissions.findByActiveTrueOrderByDomainCodeAscPermissionCodeAsc().stream()
                .map(permission -> permission.getPermissionCode()).filter(code -> !inherited.contains(code)).findFirst().orElseThrow();

        assertThatThrownBy(() -> admin.createUser(actorId, request("ANALYSTE", List.of(outside))))
                .isInstanceOf(AdminException.class)
                .satisfies(error -> assertThat(((AdminException) error).getCode()).isEqualTo("PERMISSION_OUTSIDE_ROLE"));

        assertNoTargetRows();
    }

    @Test
    void rejectsRestrictionOfProtectedAdministratorPermissionWithoutPartialRows() {
        assertThat(rolePermissions.findActivePermissionCodes("ADMINISTRATEUR")).contains("UC-064");

        assertThatThrownBy(() -> admin.createUser(actorId, request("ADMINISTRATEUR", List.of("UC-064"))))
                .isInstanceOf(AdminException.class)
                .satisfies(error -> assertThat(((AdminException) error).getCode()).isEqualTo("PROTECTED_PERMISSION"));

        assertNoTargetRows();
    }

    @Test
    @Transactional
    void roleChangeRemovesOldRestrictionsAndAuditsTheReset() {
        String denied = rolePermissions.findActivePermissionCodes("ANALYSTE").get(0);
        var created = admin.createUser(actorId, request("ANALYSTE", List.of(denied)));

        admin.updateUser(actorId, created.id(), new UpdateAdminUserRequest(created.firstName(), created.lastName(),
                created.professionalRegistration(), created.professionalEmail(), created.professionalPhone(),
                created.professionalFunction(), "CONSEILLER", created.active(), created.version()));

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.user_permissions up JOIN dbo.users u ON u.id=up.user_id "
                + "JOIN dbo.person p ON p.id=u.person_id WHERE p.professional_email=?", Integer.class, targetEmail)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE actor_user_id=? "
                + "AND action_code=N'ADMIN_USER_PERMISSIONS_ROLE_RESET' AND entity_type=N'USER'",
                Integer.class, actorId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT role_code FROM dbo.users u JOIN dbo.person p ON p.id=u.person_id "
                + "WHERE p.professional_email=?", String.class, targetEmail)).isEqualTo("CONSEILLER");
    }

    private CreateAdminUserRequest request(String role, List<String> denied) {
        return new CreateAdminUserRequest("Integration", "Target", registration, targetEmail,
                "0600000000", "Compte de test", role, true, PASSWORD, denied);
    }

    private void assertNoTargetRows() {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.person WHERE professional_email=?", Integer.class,
                targetEmail)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.users u JOIN dbo.person p ON p.id=u.person_id "
                + "WHERE p.professional_email=?", Integer.class, targetEmail)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE actor_user_id=? "
                + "AND action_code=N'ADMIN_USER_CREATED' AND entity_reference IN "
                + "(SELECT CONVERT(nvarchar(150),u.id) FROM dbo.users u JOIN dbo.person p ON p.id=u.person_id "
                + "WHERE p.professional_email=?)", Integer.class, actorId, targetEmail)).isZero();
    }

}
