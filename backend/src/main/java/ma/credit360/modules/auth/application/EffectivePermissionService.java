package ma.credit360.modules.auth.application;

import java.util.List;
import java.util.Set;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RolePermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserPermissionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EffectivePermissionService {
    private final RolePermissionRepository rolePermissions;
    private final UserPermissionRepository userPermissions;

    public EffectivePermissionService(RolePermissionRepository rolePermissions, UserPermissionRepository userPermissions) {
        this.rolePermissions = rolePermissions;
        this.userPermissions = userPermissions;
    }

    @Transactional(readOnly = true)
    public List<String> forUser(UserEntity user) {
        if (user.isMustChangePassword()) return List.of("UC-002", "UC-006");
        if (!user.isActive() || !user.getRole().isActive()) return List.of();
        Set<String> denied = Set.copyOf(userPermissions.findDeniedCodes(user.getId()));
        return rolePermissions.findActivePermissionCodes(user.getRole().getRoleCode()).stream()
                .filter(code -> !denied.contains(code)).toList();
    }
}
