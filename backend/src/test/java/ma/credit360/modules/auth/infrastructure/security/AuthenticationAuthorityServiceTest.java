package ma.credit360.modules.auth.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.SessionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RolePermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.SessionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserPermissionRepository;
import ma.credit360.modules.auth.application.EffectivePermissionService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.BadCredentialsException;

class AuthenticationAuthorityServiceTest {
    private SessionRepository sessions;
    private RolePermissionRepository rolePermissions;
    private AuthenticationAuthorityService service;
    private UUID sessionId;
    private UserEntity user;
    private RoleEntity role;

    @BeforeEach
    void setUp() {
        sessions = mock(SessionRepository.class);
        rolePermissions = mock(RolePermissionRepository.class);
        service = new AuthenticationAuthorityService(sessions,
                new EffectivePermissionService(rolePermissions, mock(UserPermissionRepository.class)));
        sessionId = UUID.randomUUID();
        user = mock(UserEntity.class);
        role = mock(RoleEntity.class);
        SessionEntity session = mock(SessionEntity.class);
        when(session.getUser()).thenReturn(user);
        when(sessions.findActive(eq(sessionId), eq(7L), any(OffsetDateTime.class))).thenReturn(Optional.of(session));
        when(user.getRole()).thenReturn(role);
        when(user.isActive()).thenReturn(true);
        when(role.isActive()).thenReturn(true);
        when(role.getRoleCode()).thenReturn("ADMINISTRATEUR");
        when(user.isMustChangePassword()).thenReturn(false);
    }

    @Test
    void returnsCurrentActiveRoleAndPermissionsFromTheDatabase() {
        when(rolePermissions.findActivePermissionCodes("ADMINISTRATEUR")).thenReturn(List.of("UC-060", "UC-062"));

        assertThat(service.loadAuthorities(sessionId, 7L))
                .containsExactly("ROLE_ADMINISTRATEUR", "UC-060", "UC-062");
        verify(sessions).findActive(eq(sessionId), eq(7L), any(OffsetDateTime.class));
        verify(rolePermissions).findActivePermissionCodes("ADMINISTRATEUR");
    }

    @Test
    void rejectsDisabledAccountsAndRolesBeforeLoadingPermissions() {
        when(user.isActive()).thenReturn(false);

        assertThatThrownBy(() -> service.loadAuthorities(sessionId, 7L))
                .isInstanceOf(BadCredentialsException.class);
        verifyNoInteractions(rolePermissions);
    }

    @Test
    void rejectsAnInactiveRoleBeforeLoadingPermissions() {
        when(role.isActive()).thenReturn(false);

        assertThatThrownBy(() -> service.loadAuthorities(sessionId, 7L))
                .isInstanceOf(BadCredentialsException.class);
        verifyNoInteractions(rolePermissions);
    }

    @Test
    void doesNotHideUnexpectedPersistenceFailuresAsInvalidCredentials() {
        when(sessions.findActive(eq(sessionId), eq(7L), any(OffsetDateTime.class)))
                .thenThrow(new org.springframework.dao.DataAccessResourceFailureException("test database unavailable"));

        assertThatThrownBy(() -> service.loadAuthorities(sessionId, 7L))
                .isInstanceOf(org.springframework.dao.DataAccessResourceFailureException.class);
        verifyNoInteractions(rolePermissions);
    }
}
