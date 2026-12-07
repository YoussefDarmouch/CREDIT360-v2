package ma.credit360.modules.auth.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RolePermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserPermissionRepository;
import org.junit.jupiter.api.Test;

class EffectivePermissionServiceTest {
    @Test
    void inheritsRolePermissionsAndRemovesOnlyTheUsersOwnDenials() {
        RolePermissionRepository rolePermissions = mock(RolePermissionRepository.class);
        UserPermissionRepository userPermissions = mock(UserPermissionRepository.class);
        EffectivePermissionService service = new EffectivePermissionService(rolePermissions, userPermissions);
        RoleEntity role = new RoleEntity("CONSEILLER", "Conseiller");
        UserEntity first = user(1L, role);
        UserEntity second = user(2L, role);
        when(rolePermissions.findActivePermissionCodes("CONSEILLER")).thenReturn(List.of("UC-005", "UC-060"));
        when(userPermissions.findDeniedCodes(1L)).thenReturn(List.of("UC-060"));
        when(userPermissions.findDeniedCodes(2L)).thenReturn(List.of());

        assertThat(service.forUser(first)).containsExactly("UC-005");
        assertThat(service.forUser(second)).containsExactly("UC-005", "UC-060");

        when(rolePermissions.findActivePermissionCodes("CONSEILLER")).thenReturn(List.of("UC-060"));
        assertThat(service.forUser(first)).isEmpty();
        assertThat(service.forUser(second)).containsExactly("UC-060");
    }

    @Test
    void temporaryPasswordRetainsOnlySecurityActions() {
        EffectivePermissionService service = new EffectivePermissionService(
                mock(RolePermissionRepository.class), mock(UserPermissionRepository.class));
        UserEntity user = user(3L, new RoleEntity("ANALYSTE", "Analyste"));
        when(user.isMustChangePassword()).thenReturn(true);
        assertThat(service.forUser(user)).containsExactly("UC-002", "UC-006");
    }

    private UserEntity user(Long id, RoleEntity role) {
        UserEntity user = mock(UserEntity.class);
        when(user.getId()).thenReturn(id);
        when(user.getRole()).thenReturn(role);
        when(user.isActive()).thenReturn(true);
        return user;
    }
}
