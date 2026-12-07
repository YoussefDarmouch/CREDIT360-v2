package ma.credit360.modules.admin.api;

import java.time.OffsetDateTime;
import java.util.List;
import ma.credit360.modules.admin.api.dto.AdminAuditDto;
import ma.credit360.modules.admin.api.dto.AdminDashboardDto;
import ma.credit360.modules.admin.api.dto.AdminUserDto;
import ma.credit360.modules.admin.api.dto.CreateAdminUserRequest;
import ma.credit360.modules.admin.api.dto.FinancialAuthorizationDto;
import ma.credit360.modules.admin.api.dto.ResetAdminUserPasswordRequest;
import ma.credit360.modules.admin.api.dto.RolePermissionsDto;
import ma.credit360.modules.admin.api.dto.SystemParameterDto;
import ma.credit360.modules.admin.api.dto.UpdateAdminUserRequest;
import ma.credit360.modules.admin.api.dto.UpdateFinancialAuthorizationRequest;
import ma.credit360.modules.admin.api.dto.UpdateRolePermissionsRequest;
import ma.credit360.modules.admin.api.dto.UpdateSystemParameterRequest;
import ma.credit360.modules.admin.application.AdminService;
import ma.credit360.modules.admin.application.UserPermissionService;
import ma.credit360.modules.admin.api.dto.UserPermissionsDto;
import ma.credit360.modules.admin.api.dto.UpdateUserPermissionsRequest;
import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import jakarta.validation.Valid;

@Validated
@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {
    private final AdminService admin;
    private final UserPermissionService userPermissions;

    public AdminController(AdminService admin, UserPermissionService userPermissions) {
        this.admin = admin;
        this.userPermissions = userPermissions;
    }

    @GetMapping("/utilisateurs/{id}/permissions")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-063')")
    public UserPermissionsDto userPermissions(@PathVariable Long id) { return userPermissions.view(id); }

    @PutMapping("/utilisateurs/{id}/permissions")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-063')")
    public UserPermissionsDto updateUserPermissions(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @Valid @RequestBody UpdateUserPermissionsRequest request) {
        return userPermissions.replace(userId(jwt), id, request);
    }

    @DeleteMapping("/utilisateurs/{id}/permissions/{code}")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-063')")
    public UserPermissionsDto restoreUserPermission(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @PathVariable String code, @RequestHeader("If-Match") String version) {
        return userPermissions.restoreOne(userId(jwt), id, code, version);
    }

    @DeleteMapping("/utilisateurs/{id}/permissions")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-063')")
    public UserPermissionsDto restoreAllUserPermissions(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @RequestHeader("If-Match") String version) {
        return userPermissions.restoreAll(userId(jwt), id, version);
    }

    @GetMapping("/dashboard")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-060')")
    public AdminDashboardDto dashboard() { return admin.dashboard(); }

    @GetMapping("/utilisateurs")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-062')")
    public Page<AdminUserDto> users(@RequestParam(required = false) String q,
            @RequestParam(required = false) String role, @RequestParam(required = false) Boolean active,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return admin.users(q, role, active, page, size);
    }

    @PostMapping("/utilisateurs")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-062')")
    public AdminUserDto createUser(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateAdminUserRequest request) {
        return admin.createUser(userId(jwt), request);
    }

    @PatchMapping("/utilisateurs/{id}")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-063')")
    public AdminUserDto updateUser(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @Valid @RequestBody UpdateAdminUserRequest request) {
        return admin.updateUser(userId(jwt), id, request);
    }

    @PostMapping("/utilisateurs/{id}/reinitialisation-mot-de-passe")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-063')")
    public void resetPassword(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @Valid @RequestBody ResetAdminUserPasswordRequest request) {
        admin.resetUserPassword(userId(jwt), id, request);
    }

    @GetMapping("/roles/permissions")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-064')")
    public List<RolePermissionsDto> rolePermissions() { return admin.rolePermissions(); }

    @PutMapping("/roles/{role}/permissions")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-064')")
    public RolePermissionsDto updateRolePermissions(@AuthenticationPrincipal Jwt jwt, @PathVariable String role,
            @Valid @RequestBody UpdateRolePermissionsRequest request) {
        return admin.updateRolePermissions(userId(jwt), role, request);
    }

    @GetMapping("/habilitations")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-067')")
    public List<FinancialAuthorizationDto> financialAuthorizations() { return admin.financialAuthorizations(); }

    @GetMapping("/habilitations/{role}/historique")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-067')")
    public List<FinancialAuthorizationDto> financialAuthorizationHistory(@PathVariable String role) {
        return admin.financialAuthorizationHistory(role);
    }

    @PutMapping("/habilitations/{role}")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-067')")
    public FinancialAuthorizationDto updateFinancialAuthorization(@AuthenticationPrincipal Jwt jwt,
            @PathVariable String role, @Valid @RequestBody UpdateFinancialAuthorizationRequest request) {
        return admin.updateFinancialAuthorization(userId(jwt), role, request);
    }

    @GetMapping("/parametres")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-068')")
    public List<SystemParameterDto> systemParameters() { return admin.systemParameters(); }

    @PutMapping("/parametres/{key}")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-068')")
    public SystemParameterDto updateSystemParameter(@AuthenticationPrincipal Jwt jwt, @PathVariable String key,
            @Valid @RequestBody UpdateSystemParameterRequest request) {
        return admin.updateSystemParameter(userId(jwt), key, request);
    }

    @GetMapping("/audit")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-069')")
    public Page<AdminAuditDto> audit(@RequestParam(required = false) Long actorId,
            @RequestParam(required = false) String action, @RequestParam(required = false) String entityType,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return admin.audit(actorId, action, entityType, from, to, page, size);
    }

    private Long userId(Jwt jwt) { return Long.valueOf(jwt.getSubject()); }
}
