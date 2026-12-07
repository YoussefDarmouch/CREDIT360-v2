package ma.credit360.modules.admin.application;

import java.nio.ByteBuffer;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import ma.credit360.modules.admin.api.dto.UpdateUserPermissionsRequest;
import ma.credit360.modules.admin.api.dto.UserPermissionDomainDto;
import ma.credit360.modules.admin.api.dto.UserPermissionEntryDto;
import ma.credit360.modules.admin.api.dto.UserPermissionsDto;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PermissionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserPermissionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.PermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RolePermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserPermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserPermissionService {
    private static final Set<String> PROTECTED_ADMIN = Set.of("UC-064", "UC-069");
    private static final Set<String> LAST_ADMIN_ESSENTIAL = Set.of("UC-062", "UC-063");
    private final UserRepository users;
    private final RoleRepository roleLocks;
    private final RolePermissionRepository rolePermissions;
    private final UserPermissionRepository userPermissions;
    private final PermissionRepository permissions;
    private final AuditService audit;
    private final ObjectMapper objectMapper;

    public UserPermissionService(UserRepository users, RoleRepository roleLocks, RolePermissionRepository rolePermissions,
            UserPermissionRepository userPermissions, PermissionRepository permissions,
            AuditService audit, ObjectMapper objectMapper) {
        this.users = users;
        this.roleLocks = roleLocks;
        this.rolePermissions = rolePermissions;
        this.userPermissions = userPermissions;
        this.permissions = permissions;
        this.audit = audit;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public UserPermissionsDto view(Long userId) {
        UserEntity user = users.findById(userId).orElseThrow(() -> failure(HttpStatus.NOT_FOUND,
                "USER_NOT_FOUND", "Utilisateur introuvable."));
        return viewFor(user);
    }

    @Transactional
    public UserPermissionsDto replace(Long actorId, Long userId, UpdateUserPermissionsRequest request) {
        // Keep the same role-then-user lock order as account activation and role changes.
        // This serializes permission restrictions with changes to the last active administrator.
        roleLocks.lockByRoleCode("ADMINISTRATEUR").orElseThrow();
        UserEntity user = users.lockById(userId).orElseThrow(() -> failure(HttpStatus.NOT_FOUND,
                "USER_NOT_FOUND", "Utilisateur introuvable."));
        List<UserPermissionEntity> existing = userPermissions.findAllForUser(userId);
        if (!version(user, existing).equals(request.version())) throw failure(HttpStatus.CONFLICT,
                "STALE_USER_PERMISSIONS", "Les restrictions ont changé. Rechargez la page.");
        Set<String> requested = validateDenials(user, request.deniedPermissionCodes());
        Set<String> before = existing.stream().map(row -> row.getPermission().getPermissionCode()).collect(Collectors.toSet());
        if (!before.equals(requested)) {
            existing.stream().filter(row -> !requested.contains(row.getPermission().getPermissionCode()))
                    .forEach(userPermissions::delete);
            for (String code : requested) {
                if (!before.contains(code)) {
                    PermissionEntity permission = permissions.findById(code).orElseThrow();
                    userPermissions.save(new UserPermissionEntity(user, permission, actorId));
                }
            }
            userPermissions.flush();
            audit.recordAdministrative(actorId, "ADMIN_USER_PERMISSIONS_UPDATED", "USER", userId.toString(),
                    json(Map.of("before", before.stream().sorted().toList(), "after", requested.stream().sorted().toList())));
        }
        return viewFor(user);
    }

    @Transactional
    public UserPermissionsDto restoreOne(Long actorId, Long userId, String permissionCode, String version) {
        UserPermissionsDto current = view(userId);
        if (!current.inheritedPermissionCodes().contains(permissionCode)) throw failure(HttpStatus.FORBIDDEN,
                "PERMISSION_OUTSIDE_ROLE", "La permission ne fait pas partie du rôle actif.");
        return replace(actorId, userId, new UpdateUserPermissionsRequest(
                current.deniedPermissionCodes().stream().filter(code -> !code.equals(permissionCode)).toList(), version));
    }

    @Transactional
    public UserPermissionsDto restoreAll(Long actorId, Long userId, String version) {
        return replace(actorId, userId, new UpdateUserPermissionsRequest(List.of(), version));
    }

    @Transactional
    public void applyForNewUser(Long actorId, UserEntity user, List<String> deniedCodes) {
        Set<String> requested = validateDenials(user, deniedCodes == null ? List.of() : deniedCodes);
        for (String code : requested) {
            PermissionEntity permission = permissions.findById(code).orElseThrow();
            userPermissions.save(new UserPermissionEntity(user, permission, actorId));
        }
        if (!requested.isEmpty()) userPermissions.flush();
        if (!requested.isEmpty()) audit.recordAdministrative(actorId, "ADMIN_USER_PERMISSIONS_UPDATED", "USER",
                user.getId().toString(), json(Map.of("before", List.of(), "after", requested.stream().sorted().toList())));
    }

    @Transactional
    public void clearForRoleChange(Long actorId, UserEntity user, String previousRole) {
        List<UserPermissionEntity> existing = userPermissions.findAllForUser(user.getId());
        if (existing.isEmpty()) return;
        List<String> before = existing.stream().map(row -> row.getPermission().getPermissionCode()).sorted().toList();
        userPermissions.deleteAll(existing);
        userPermissions.flush();
        audit.recordAdministrative(actorId, "ADMIN_USER_PERMISSIONS_ROLE_RESET", "USER", user.getId().toString(),
                json(Map.of("before", before, "after", List.of(), "previousRole", previousRole,
                        "newRole", user.getRole().getRoleCode())));
    }

    private UserPermissionsDto viewFor(UserEntity user) {
        List<String> inherited = rolePermissions.findActivePermissionCodes(user.getRole().getRoleCode());
        List<UserPermissionEntity> rows = userPermissions.findAllForUser(user.getId());
        Set<String> denied = rows.stream().map(row -> row.getPermission().getPermissionCode())
                .filter(inherited::contains).collect(Collectors.toSet());
        List<String> effective = inherited.stream().filter(code -> !denied.contains(code)).toList();
        Set<String> protectedCodes = protectedCodes(user);
        Map<String, List<UserPermissionEntryDto>> grouped = new LinkedHashMap<>();
        permissions.findByActiveTrueOrderByDomainCodeAscPermissionCodeAsc().stream()
                .filter(permission -> inherited.contains(permission.getPermissionCode()))
                .forEach(permission -> {
                    String code = permission.getPermissionCode();
                    grouped.computeIfAbsent(permission.getDomainCode(), ignored -> new ArrayList<>())
                            .add(new UserPermissionEntryDto(code, permission.getDescription(), true,
                                    denied.contains(code), effective.contains(code), !protectedCodes.contains(code)));
                });
        List<UserPermissionDomainDto> domains = grouped.entrySet().stream()
                .map(entry -> new UserPermissionDomainDto(entry.getKey(), entry.getValue())).toList();
        return new UserPermissionsDto(user.getId(), user.getFullName(), user.getRole().getRoleCode(),
                version(user, rows), inherited, denied.stream().sorted().toList(), effective, domains);
    }

    private Set<String> validateDenials(UserEntity user, List<String> codes) {
        if (codes == null || codes.stream().anyMatch(code -> code == null || code.isBlank()))
            throw failure(HttpStatus.BAD_REQUEST, "INVALID_PERMISSION", "La liste des restrictions est invalide.");
        Set<String> requested = Set.copyOf(codes);
        if (requested.size() != codes.size()) throw failure(HttpStatus.BAD_REQUEST,
                "DUPLICATE_PERMISSION", "La liste contient des permissions en double.");
        Set<String> inherited = Set.copyOf(rolePermissions.findActivePermissionCodes(user.getRole().getRoleCode()));
        if (!inherited.containsAll(requested)) throw failure(HttpStatus.FORBIDDEN,
                "PERMISSION_OUTSIDE_ROLE", "Une permission ne fait pas partie du rôle actif.");
        if (!java.util.Collections.disjoint(requested, protectedCodes(user))) throw failure(HttpStatus.FORBIDDEN,
                "PROTECTED_PERMISSION", "Une permission d'administration protégée ne peut pas être retirée.");
        return requested;
    }

    private Set<String> protectedCodes(UserEntity user) {
        if (!"ADMINISTRATEUR".equals(user.getRole().getRoleCode())) return Set.of();
        if (user.isActive() && users.countByRole_RoleCodeAndActiveTrue("ADMINISTRATEUR") <= 1)
            return Set.of("UC-062", "UC-063", "UC-064", "UC-069");
        return PROTECTED_ADMIN;
    }

    private String version(UserEntity user, List<UserPermissionEntity> rows) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            if (user.getRowVersion() != null) digest.update(user.getRowVersion());
            rows.stream().sorted((a, b) -> a.getPermission().getPermissionCode()
                    .compareTo(b.getPermission().getPermissionCode())).forEach(row -> {
                        digest.update(row.getPermission().getPermissionCode().getBytes(java.nio.charset.StandardCharsets.UTF_8));
                        if (row.getRowVersion() != null) digest.update(row.getRowVersion());
                        else digest.update(ByteBuffer.allocate(Long.BYTES).putLong(row.getId() == null ? 0 : row.getId()).array());
                    });
            return Base64.getEncoder().encodeToString(digest.digest());
        } catch (NoSuchAlgorithmException exception) { throw new IllegalStateException(exception); }
    }

    private String json(Object value) {
        try { return objectMapper.writeValueAsString(value); }
        catch (JsonProcessingException exception) { throw new IllegalStateException(exception); }
    }

    private AdminException failure(HttpStatus status, String code, String message) {
        return new AdminException(status, code, message);
    }
}
