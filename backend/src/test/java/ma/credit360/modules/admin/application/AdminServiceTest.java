package ma.credit360.modules.admin.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import com.fasterxml.jackson.databind.ObjectMapper;
import ma.credit360.modules.admin.api.dto.CreateAdminUserRequest;
import ma.credit360.modules.admin.api.dto.ResetAdminUserPasswordRequest;
import ma.credit360.modules.admin.api.dto.UpdateFinancialAuthorizationRequest;
import ma.credit360.modules.admin.api.dto.UpdateAdminUserRequest;
import ma.credit360.modules.admin.api.dto.UpdateRolePermissionsRequest;
import ma.credit360.modules.admin.infrastructure.persistence.repository.FinancialAuthorizationRepository;
import ma.credit360.modules.admin.infrastructure.persistence.repository.SystemParameterRepository;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PermissionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PersonEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.AuditLogRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.PermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RolePermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.SessionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.PersonRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class AdminServiceTest {
    private UserRepository users;
    private RoleRepository roles;
    private PermissionRepository permissions;
    private RolePermissionRepository rolePermissions;
    private SessionRepository sessions;
    private FinancialAuthorizationRepository financialAuthorizations;
    private AuditService audit;
    private BCryptPasswordEncoder passwordEncoder;
    private AdminService service;
    private UserPermissionService individualPermissions;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        roles = mock(RoleRepository.class);
        permissions = mock(PermissionRepository.class);
        rolePermissions = mock(RolePermissionRepository.class);
        sessions = mock(SessionRepository.class);
        financialAuthorizations = mock(FinancialAuthorizationRepository.class);
        audit = mock(AuditService.class);
        individualPermissions = mock(UserPermissionService.class);
        passwordEncoder = new BCryptPasswordEncoder();
        service = new AdminService(users, mock(PersonRepository.class), roles, permissions, rolePermissions, sessions,
                mock(AuditLogRepository.class), financialAuthorizations,
                mock(SystemParameterRepository.class), passwordEncoder, audit, new ObjectMapper(),
                individualPermissions, mock(CreationFailureProbe.class));
    }

    @Test
    void createsAUserWithBcryptTemporaryPasswordAndForcesChange() {
        String temporaryPassword = UUID.randomUUID().toString().replace("-", "") + "!";
        RoleEntity role = new RoleEntity("CONSEILLER", "Conseiller");
        when(users.findByNormalizedEmail("new.user@example.test")).thenReturn(Optional.empty());
        when(roles.findByRoleCodeAndActiveTrue("CONSEILLER")).thenReturn(Optional.of(role));
        when(users.saveAndFlush(any(UserEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var created = service.createUser(7L, new CreateAdminUserRequest(
                "Nouvel", "Utilisateur", "MAT-TEST-1", " New.User@example.test ", null, "Conseiller", "CONSEILLER", true, temporaryPassword));

        assertThat(created.email()).isEqualTo("new.user@example.test");
        assertThat(created.firstName()).isEqualTo("Nouvel");
        assertThat(created.professionalRegistration()).isEqualTo("MAT-TEST-1");
        assertThat(created.mustChangePassword()).isTrue();
        assertThat(created.toString()).doesNotContain(temporaryPassword);
        verify(users).saveAndFlush(org.mockito.ArgumentMatchers.argThat(user ->
                user.isMustChangePassword() && user.getPasswordHash().startsWith("$2")
                        && passwordEncoder.matches(temporaryPassword, user.getPasswordHash())));
        verify(audit).recordAdministrative(eq(7L), eq("ADMIN_USER_CREATED"), eq("USER"), eq("null"),
                argThat(details -> details.contains("new.user@example.test") && !details.contains(temporaryPassword)));
    }

    @Test
    void refusesDisablingTheLastActiveAdministratorWithoutMutation() {
        RoleEntity adminRole = new RoleEntity("ADMINISTRATEUR", "Administrateur");
        RoleEntity advisorRole = new RoleEntity("CONSEILLER", "Conseiller");
        UserEntity admin = mock(UserEntity.class);
        when(admin.getId()).thenReturn(8L);
        when(admin.getRole()).thenReturn(adminRole);
        when(admin.isActive()).thenReturn(true);
        when(admin.getEmail()).thenReturn("admin@example.test");
        when(admin.getFullName()).thenReturn("Admin");
        when(admin.getRowVersion()).thenReturn(null);
        when(admin.getCreatedAt()).thenReturn(OffsetDateTime.now());
        when(roles.lockByRoleCode("ADMINISTRATEUR")).thenReturn(Optional.of(adminRole));
        when(users.lockById(8L)).thenReturn(Optional.of(admin));
        when(users.findByNormalizedEmail("admin@example.test")).thenReturn(Optional.of(admin));
        when(roles.findByRoleCodeAndActiveTrue("CONSEILLER")).thenReturn(Optional.of(advisorRole));
        when(users.countByRole_RoleCodeAndActiveTrue("ADMINISTRATEUR")).thenReturn(1L);

        assertThatThrownBy(() -> service.updateUser(8L, 8L, new UpdateAdminUserRequest(
                null, null, null, "admin@example.test", null, null, "CONSEILLER", false, "")))
                .isInstanceOf(AdminException.class)
                .satisfies(error -> assertThat(((AdminException) error).getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verify(users, never()).saveAndFlush(any());
        verify(sessions, never()).revokeAllForUser(any(), any());
        verify(audit, never()).recordAdministrative(any(), anyString(), anyString(), anyString(), anyString());
    }

    @Test
    void roleChangeClearsIndividualRestrictionsAndRevokesSessions() {
        RoleEntity adminRole = new RoleEntity("ADMINISTRATEUR", "Administrateur");
        RoleEntity advisorRole = new RoleEntity("CONSEILLER", "Conseiller");
        UserEntity user = mock(UserEntity.class);
        when(user.getId()).thenReturn(8L);
        when(user.getRole()).thenReturn(adminRole);
        when(user.getPerson()).thenReturn(PersonEntity.legacy("admin@example.test", "Admin test"));
        when(user.getEmail()).thenReturn("admin@example.test");
        when(user.getFullName()).thenReturn("Admin test");
        when(user.isActive()).thenReturn(true);
        when(roles.lockByRoleCode("ADMINISTRATEUR")).thenReturn(Optional.of(adminRole));
        when(roles.findByRoleCodeAndActiveTrue("CONSEILLER")).thenReturn(Optional.of(advisorRole));
        when(users.lockById(8L)).thenReturn(Optional.of(user));
        when(users.findByNormalizedEmail("admin@example.test")).thenReturn(Optional.of(user));
        when(users.countByRole_RoleCodeAndActiveTrue("ADMINISTRATEUR")).thenReturn(2L);
        when(users.saveAndFlush(user)).thenReturn(user);

        service.updateUser(7L, 8L, new UpdateAdminUserRequest(null, null, null,
                "admin@example.test", null, null, "CONSEILLER", true, ""));

        verify(individualPermissions).clearForRoleChange(7L, user, "ADMINISTRATEUR");
        verify(sessions).revokeAllForUser(eq(8L), any(OffsetDateTime.class));
    }

    @Test
    void rejectsDuplicateEmailWithoutCreatingAUser() {
        UserEntity existing = mock(UserEntity.class);
        when(users.findByNormalizedEmail("existing@example.test")).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> service.createUser(7L, new CreateAdminUserRequest(
                "Test", "Utilisateur", "MAT-TEST-2", "existing@example.test", null, "Conseiller", "CONSEILLER", true, "a-long-temporary-password")))
                .isInstanceOf(AdminException.class)
                .satisfies(error -> assertThat(((AdminException) error).getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verify(users, never()).saveAndFlush(any());
        verify(audit, never()).recordAdministrative(any(), anyString(), anyString(), anyString(), anyString());
    }

    @Test
    void rejectsDuplicateProfessionalRegistrationWithoutCreatingAUser() {
        var persons = mock(PersonRepository.class);
        var localService = new AdminService(users, persons, roles, permissions, rolePermissions, sessions,
                mock(AuditLogRepository.class), financialAuthorizations,
                mock(SystemParameterRepository.class), passwordEncoder, audit, new ObjectMapper(),
                mock(UserPermissionService.class), mock(CreationFailureProbe.class));
        when(persons.findByNormalizedRegistration("MAT-EXISTANT"))
                .thenReturn(Optional.of(new ma.credit360.modules.auth.infrastructure.persistence.entity.PersonEntity(
                        "Test", "Existant", "MAT-EXISTANT", "existing@example.test", null, "Conseiller")));
        assertThatThrownBy(() -> localService.createUser(7L, new CreateAdminUserRequest(
                "Test", "Nouveau", "MAT-EXISTANT", "new@example.test", null, "Conseiller",
                "CONSEILLER", true, "a-long-temporary-password")))
                .isInstanceOf(AdminException.class)
                .satisfies(error -> assertThat(((AdminException) error).getStatus()).isEqualTo(HttpStatus.CONFLICT));
        verify(users, never()).saveAndFlush(any());
    }

    @Test
    void administrativePasswordResetHashesPasswordRequiresChangeAndRevokesSessions() {
        UserEntity user = mock(UserEntity.class);
        when(users.lockById(22L)).thenReturn(Optional.of(user));
        when(users.saveAndFlush(user)).thenReturn(user);
        String temporaryPassword = UUID.randomUUID().toString().replace("-", "") + "!";

        service.resetUserPassword(7L, 22L, new ResetAdminUserPasswordRequest(temporaryPassword));

        verify(user).setAdministrativePassword(argThat(hash -> hash.startsWith("$2")
                && passwordEncoder.matches(temporaryPassword, hash)), any(OffsetDateTime.class));
        verify(sessions).revokeAllForUser(eq(22L), any(OffsetDateTime.class));
        verify(users).saveAndFlush(user);
        verify(audit).recordAdministrative(7L, "ADMIN_USER_PASSWORD_RESET", "USER", "22", "{}");
    }

    @Test
    void rejectsFinancialAuthorizationWithInvertedRangeWithoutClosingCurrentVersion() {
        RoleEntity role = new RoleEntity("ANALYSTE", "Analyste");
        when(roles.lockByRoleCode("ANALYSTE")).thenReturn(Optional.of(role));

        assertThatThrownBy(() -> service.updateFinancialAuthorization(7L, "analyste",
                new UpdateFinancialAuthorizationRequest(new java.math.BigDecimal("10"),
                        new java.math.BigDecimal("9"), true, "Test")))
                .isInstanceOf(AdminException.class)
                .satisfies(error -> assertThat(((AdminException) error).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        verify(financialAuthorizations, never()).lockActiveForRole(anyString());
        verify(financialAuthorizations, never()).saveAndFlush(any());
    }

    @Test
    void refusesRemovingProtectedAdministratorPermissionsBeforeAnyChange() {
        RoleEntity adminRole = new RoleEntity("ADMINISTRATEUR", "Administrateur");
        when(roles.lockByRoleCode("ADMINISTRATEUR")).thenReturn(Optional.of(adminRole));
        List<PermissionEntity> activePermissions = List.of(permission("UC-064"), permission("UC-069"));
        when(permissions.findByActiveTrueOrderByDomainCodeAscPermissionCodeAsc()).thenReturn(activePermissions);

        assertThatThrownBy(() -> service.updateRolePermissions(9L, "ADMINISTRATEUR",
                new UpdateRolePermissionsRequest(List.of("UC-069"))))
                .isInstanceOf(AdminException.class)
                .satisfies(error -> assertThat(((AdminException) error).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

        verify(rolePermissions, never()).findAllForRole(anyString());
        verify(sessions, never()).revokeAllForRole(anyString(), any(OffsetDateTime.class));
    }

    private PermissionEntity permission(String code) {
        PermissionEntity permission = mock(PermissionEntity.class);
        when(permission.getPermissionCode()).thenReturn(code);
        return permission;
    }
}
