package ma.credit360.modules.admin.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.times;

import java.util.List;
import java.util.ArrayList;
import java.util.Optional;
import com.fasterxml.jackson.databind.ObjectMapper;
import ma.credit360.modules.admin.api.dto.UpdateUserPermissionsRequest;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PermissionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserPermissionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.PermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RolePermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserPermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.mockito.InOrder;

class UserPermissionServiceTest {
    private UserRepository users;
    private RoleRepository roleLocks;
    private RolePermissionRepository roles;
    private UserPermissionRepository restrictions;
    private PermissionRepository permissions;
    private AuditService audit;
    private UserPermissionService service;
    private UserEntity user;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        roleLocks = mock(RoleRepository.class);
        roles = mock(RolePermissionRepository.class);
        restrictions = mock(UserPermissionRepository.class);
        permissions = mock(PermissionRepository.class);
        audit = mock(AuditService.class);
        service = new UserPermissionService(users, roleLocks, roles, restrictions, permissions, audit, new ObjectMapper());
        user = mock(UserEntity.class);
        when(user.getId()).thenReturn(42L);
        when(user.getRole()).thenReturn(new RoleEntity("ADMINISTRATEUR", "Administrateur"));
        when(user.getFullName()).thenReturn("Compte test");
        when(user.isActive()).thenReturn(true);
        when(users.findById(42L)).thenReturn(Optional.of(user));
        when(users.lockById(42L)).thenReturn(Optional.of(user));
        when(roleLocks.lockByRoleCode("ADMINISTRATEUR")).thenReturn(Optional.of(new RoleEntity("ADMINISTRATEUR", "Administrateur")));
        when(restrictions.findAllForUser(42L)).thenReturn(List.of());
        when(roles.findActivePermissionCodes("ADMINISTRATEUR"))
                .thenReturn(List.of("UC-005", "UC-060", "UC-062", "UC-063", "UC-064", "UC-069"));
        when(permissions.findByActiveTrueOrderByDomainCodeAscPermissionCodeAsc()).thenReturn(List.of());
        when(users.countByRole_RoleCodeAndActiveTrue("ADMINISTRATEUR")).thenReturn(2L);
    }

    @Test
    void rejectsPermissionOutsideRoleWithoutMutation() {
        String version = service.view(42L).version();
        assertThatThrownBy(() -> service.replace(7L, 42L,
                new UpdateUserPermissionsRequest(List.of("UC-999"), version)))
                .isInstanceOf(AdminException.class)
                .satisfies(error -> assertThat(((AdminException) error).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
        verify(restrictions, never()).save(any());
        verify(audit, never()).recordAdministrative(any(), any(), any(), any(), any());
    }

    @Test
    void protectsAdministratorCapabilitiesAndTheLastActiveAdministrator() {
        String version = service.view(42L).version();
        assertThatThrownBy(() -> service.replace(7L, 42L,
                new UpdateUserPermissionsRequest(List.of("UC-064"), version)))
                .isInstanceOf(AdminException.class);
        assertThatThrownBy(() -> service.replace(7L, 42L,
                new UpdateUserPermissionsRequest(List.of("UC-069"), version)))
                .isInstanceOf(AdminException.class);
        when(users.countByRole_RoleCodeAndActiveTrue("ADMINISTRATEUR")).thenReturn(1L);
        assertThatThrownBy(() -> service.replace(7L, 42L,
                new UpdateUserPermissionsRequest(List.of("UC-063"), version)))
                .isInstanceOf(AdminException.class);
        verify(restrictions, never()).save(any());
    }

    @Test
    void refusesStaleRestrictionVersionBeforeMutation() {
        assertThatThrownBy(() -> service.replace(7L, 42L,
                new UpdateUserPermissionsRequest(List.of("UC-060"), "stale")))
                .isInstanceOf(AdminException.class)
                .satisfies(error -> assertThat(((AdminException) error).getStatus()).isEqualTo(HttpStatus.CONFLICT));
        verify(restrictions, never()).save(any());
        verify(audit, never()).recordAdministrative(any(), any(), any(), any(), any());
    }

    @Test
    void serializesRestrictionUpdatesWithAdministratorAccountChangesUsingRoleThenUserLockOrder() {
        PermissionEntity permission = mock(PermissionEntity.class);
        when(permission.getPermissionCode()).thenReturn("UC-060");
        when(permissions.findById("UC-060")).thenReturn(Optional.of(permission));
        when(restrictions.save(any(UserPermissionEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));
        String version = service.view(42L).version();

        service.replace(7L, 42L, new UpdateUserPermissionsRequest(List.of("UC-060"), version));

        InOrder lockOrder = org.mockito.Mockito.inOrder(roleLocks, users);
        lockOrder.verify(roleLocks).lockByRoleCode("ADMINISTRATEUR");
        lockOrder.verify(users).lockById(42L);
    }

    @Test
    void deniesAndRestoresInheritedPermissionWithAuditAndFreshVersion() {
        List<UserPermissionEntity> rows = new ArrayList<>();
        PermissionEntity permission = mock(PermissionEntity.class);
        when(permission.getPermissionCode()).thenReturn("UC-060");
        when(permissions.findById("UC-060")).thenReturn(Optional.of(permission));
        when(restrictions.findAllForUser(42L)).thenAnswer(ignored -> List.copyOf(rows));
        when(restrictions.save(any(UserPermissionEntity.class))).thenAnswer(invocation -> {
            UserPermissionEntity row = invocation.getArgument(0);
            rows.add(row);
            return row;
        });
        doAnswer(invocation -> { rows.remove(invocation.getArgument(0)); return null; })
                .when(restrictions).delete(any(UserPermissionEntity.class));

        var initial = service.view(42L);
        var denied = service.replace(7L, 42L,
                new UpdateUserPermissionsRequest(List.of("UC-060"), initial.version()));
        assertThat(denied.deniedPermissionCodes()).containsExactly("UC-060");
        assertThat(denied.effectivePermissionCodes()).doesNotContain("UC-060");
        assertThat(denied.version()).isNotEqualTo(initial.version());

        var restored = service.replace(7L, 42L,
                new UpdateUserPermissionsRequest(List.of(), denied.version()));
        assertThat(restored.deniedPermissionCodes()).isEmpty();
        assertThat(restored.effectivePermissionCodes()).contains("UC-060");
        verify(audit, times(2)).recordAdministrative(eq(7L), eq("ADMIN_USER_PERMISSIONS_UPDATED"),
                eq("USER"), eq("42"), any());
    }

    @Test
    void clearsPreviousRestrictionsWhenTheAccountRoleChanges() {
        UserPermissionEntity row = mock(UserPermissionEntity.class);
        PermissionEntity permission = mock(PermissionEntity.class);
        when(permission.getPermissionCode()).thenReturn("UC-060");
        when(row.getPermission()).thenReturn(permission);
        when(restrictions.findAllForUser(42L)).thenReturn(List.of(row));

        service.clearForRoleChange(7L, user, "ANALYSTE");

        verify(restrictions).deleteAll(List.of(row));
        verify(restrictions).flush();
        verify(audit).recordAdministrative(eq(7L), eq("ADMIN_USER_PERMISSIONS_ROLE_RESET"),
                eq("USER"), eq("42"), any());
    }
}
