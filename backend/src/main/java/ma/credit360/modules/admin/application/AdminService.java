package ma.credit360.modules.admin.application;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import ma.credit360.modules.admin.api.dto.AdminAuditDto;
import ma.credit360.modules.admin.api.dto.AdminDashboardDto;
import ma.credit360.modules.admin.api.dto.AdminUserDto;
import ma.credit360.modules.admin.api.dto.CreateAdminUserRequest;
import ma.credit360.modules.admin.api.dto.FinancialAuthorizationDto;
import ma.credit360.modules.admin.api.dto.PermissionDomainDto;
import ma.credit360.modules.admin.api.dto.PermissionDto;
import ma.credit360.modules.admin.api.dto.ResetAdminUserPasswordRequest;
import ma.credit360.modules.admin.api.dto.RolePermissionsDto;
import ma.credit360.modules.admin.api.dto.SystemParameterDto;
import ma.credit360.modules.admin.api.dto.UpdateAdminUserRequest;
import ma.credit360.modules.admin.api.dto.UpdateFinancialAuthorizationRequest;
import ma.credit360.modules.admin.api.dto.UpdateRolePermissionsRequest;
import ma.credit360.modules.admin.api.dto.UpdateSystemParameterRequest;
import ma.credit360.modules.admin.infrastructure.persistence.entity.FinancialAuthorizationEntity;
import ma.credit360.modules.admin.infrastructure.persistence.entity.SystemParameterEntity;
import ma.credit360.modules.admin.infrastructure.persistence.repository.FinancialAuthorizationRepository;
import ma.credit360.modules.admin.infrastructure.persistence.repository.SystemParameterRepository;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.auth.infrastructure.persistence.entity.AuditLogEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PermissionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RolePermissionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PersonEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.AuditLogRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.PermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RolePermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.SessionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.PersonRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminService {
    private static final String ADMIN_ROLE = "ADMINISTRATEUR";
    private static final Set<String> ADMIN_GUARD_PERMISSIONS = Set.of("UC-064", "UC-069");

    private final UserRepository users;
    private final PersonRepository persons;
    private final RoleRepository roles;
    private final PermissionRepository permissions;
    private final RolePermissionRepository rolePermissions;
    private final SessionRepository sessions;
    private final AuditLogRepository auditLogs;
    private final FinancialAuthorizationRepository financialAuthorizations;
    private final SystemParameterRepository systemParameters;
    private final PasswordEncoder passwordEncoder;
    private final AuditService audit;
    private final ObjectMapper objectMapper;
    private final UserPermissionService individualPermissions;
    private final CreationFailureProbe creationFailureProbe;

    public AdminService(UserRepository users, PersonRepository persons, RoleRepository roles, PermissionRepository permissions,
            RolePermissionRepository rolePermissions, SessionRepository sessions, AuditLogRepository auditLogs,
            FinancialAuthorizationRepository financialAuthorizations, SystemParameterRepository systemParameters,
            PasswordEncoder passwordEncoder, AuditService audit, ObjectMapper objectMapper,
            UserPermissionService individualPermissions,
            CreationFailureProbe creationFailureProbe) {
        this.users = users;
        this.persons = persons;
        this.roles = roles;
        this.permissions = permissions;
        this.rolePermissions = rolePermissions;
        this.sessions = sessions;
        this.auditLogs = auditLogs;
        this.financialAuthorizations = financialAuthorizations;
        this.systemParameters = systemParameters;
        this.passwordEncoder = passwordEncoder;
        this.audit = audit;
        this.objectMapper = objectMapper;
        this.individualPermissions = individualPermissions;
        this.creationFailureProbe = creationFailureProbe;
    }

    @Transactional(readOnly = true)
    public AdminDashboardDto dashboard() {
        Map<String, Long> byRole = new LinkedHashMap<>();
        roles.findAll().stream().sorted((a, b) -> a.getRoleCode().compareTo(b.getRoleCode()))
                .forEach(role -> byRole.put(role.getRoleCode(), users.countByRole_RoleCode(role.getRoleCode())));
        List<AdminAuditDto> activity = auditLogs
                .findTop10ByActionCodeStartingWithOrderByOccurredAtDesc("ADMIN_")
                .stream().map(this::toAuditDto).toList();
        return new AdminDashboardDto(users.count(), users.countByActiveTrue(), users.countByActiveFalse(), byRole, activity);
    }

    @Transactional(readOnly = true)
    public Page<AdminUserDto> users(String query, String roleCode, Boolean active, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 100),
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        String normalizedQuery = query == null || query.isBlank() ? null : query.trim();
        String normalizedRole = roleCode == null || roleCode.isBlank() ? null : roleCode.trim().toUpperCase(Locale.ROOT);
        return users.searchForAdministration(normalizedQuery, normalizedRole, active, pageable).map(this::toUserDto);
    }

    @Transactional
    public AdminUserDto createUser(Long actorId, CreateAdminUserRequest request) {
        String email = normalizeEmail(request.professionalEmail());
        if (users.findByNormalizedEmail(email).isPresent()) {
            throw conflict("USER_EMAIL_EXISTS", "Cette adresse e-mail est déjà utilisée.");
        }
        String registration = request.professionalRegistration().trim().toUpperCase(Locale.ROOT);
        if (persons.findByNormalizedRegistration(registration).isPresent())
            throw conflict("PERSON_REGISTRATION_EXISTS", "Ce matricule est déjà utilisé.");
        RoleEntity role = activeRole(request.roleCode());
        if (ADMIN_ROLE.equals(role.getRoleCode())) roles.lockByRoleCode(ADMIN_ROLE).orElseThrow();
        validatePassword(request.temporaryPassword());
        String encodedPassword = passwordEncoder.encode(request.temporaryPassword());
        PersonEntity person = new PersonEntity(request.firstName(), request.lastName(), registration, email,
                request.professionalPhone(), request.professionalFunction());
        UserEntity user = new UserEntity(person, encodedPassword, role);
        user.setActiveAtCreation(request.active());
        user.setAdministrativePassword(encodedPassword, now());
        AdminUserDto result = toUserDto(users.saveAndFlush(user));
        individualPermissions.applyForNewUser(actorId, user, request.deniedPermissionCodes());
        creationFailureProbe.afterSave();
        audit.recordAdministrative(actorId, "ADMIN_USER_CREATED", "USER", String.valueOf(result.id()),
                safeJson(Map.of("email", result.email(), "roleCode", result.roleCode())));
        return result;
    }

    @Transactional
    public AdminUserDto updateUser(Long actorId, Long userId, UpdateAdminUserRequest request) {
        roles.lockByRoleCode(ADMIN_ROLE).orElseThrow();
        UserEntity user = users.lockById(userId).orElseThrow(() -> notFound("USER_NOT_FOUND", "Utilisateur introuvable."));
        String expectedVersion = encodeVersion(user.getRowVersion());
        if (!expectedVersion.equals(request.version())) throw conflict("STALE_USER_VERSION", "Le compte a été modifié. Rechargez la liste.");
        String email = normalizeEmail(request.professionalEmail());
        users.findByNormalizedEmail(email).filter(existing -> !existing.getId().equals(userId))
                .ifPresent(existing -> { throw conflict("USER_EMAIL_EXISTS", "Cette adresse e-mail est déjà utilisée."); });
        String registration = request.professionalRegistration() == null || request.professionalRegistration().isBlank()
                ? null : request.professionalRegistration().trim().toUpperCase(Locale.ROOT);
        if (registration != null) persons.findByNormalizedRegistration(registration)
                .filter(existing -> !existing.getId().equals(user.getPerson().getId()))
                .ifPresent(existing -> { throw conflict("PERSON_REGISTRATION_EXISTS", "Ce matricule est déjà utilisé."); });
        RoleEntity newRole = activeRole(request.roleCode());
        String previousRole = user.getRole().getRoleCode();
        boolean roleChanged = !previousRole.equals(newRole.getRoleCode());
        boolean activeChanged = user.isActive() != request.active();
        boolean removesLastAdmin = ADMIN_ROLE.equals(user.getRole().getRoleCode())
                && user.isActive() && (roleChanged || !request.active());
        if (removesLastAdmin && users.countByRole_RoleCodeAndActiveTrue(ADMIN_ROLE) <= 1) {
            throw conflict("LAST_ACTIVE_ADMIN", "Le dernier administrateur actif ne peut pas être désactivé ou rétrogradé.");
        }
        user.updateProfessionalIdentity(request.firstName(), request.lastName(), registration, email,
                request.professionalPhone(), request.professionalFunction(), newRole, request.active(), now());
        if (roleChanged) individualPermissions.clearForRoleChange(actorId, user, previousRole);
        if (roleChanged || activeChanged) sessions.revokeAllForUser(userId, now());
        AdminUserDto result = toUserDto(users.saveAndFlush(user));
        audit.recordAdministrative(actorId, "ADMIN_USER_UPDATED", "USER", userId.toString(),
                safeJson(Map.of("email", result.email(), "roleCode", result.roleCode(), "active", result.active())));
        return result;
    }

    @Transactional
    public void resetUserPassword(Long actorId, Long userId, ResetAdminUserPasswordRequest request) {
        UserEntity user = users.lockById(userId).orElseThrow(() -> notFound("USER_NOT_FOUND", "Utilisateur introuvable."));
        validatePassword(request.temporaryPassword());
        user.setAdministrativePassword(passwordEncoder.encode(request.temporaryPassword()), now());
        sessions.revokeAllForUser(userId, now());
        users.saveAndFlush(user);
        audit.recordAdministrative(actorId, "ADMIN_USER_PASSWORD_RESET", "USER", userId.toString(), "{}");
    }

    @Transactional(readOnly = true)
    public List<RolePermissionsDto> rolePermissions() {
        return roles.findAll().stream().filter(RoleEntity::isActive)
                .sorted((a, b) -> a.getRoleCode().compareTo(b.getRoleCode()))
                .map(role -> rolePermissionView(role.getRoleCode())).toList();
    }

    @Transactional(readOnly = true)
    public RolePermissionsDto rolePermissionView(String roleCode) {
        RoleEntity role = roles.findById(roleCode.toUpperCase(Locale.ROOT))
                .orElseThrow(() -> notFound("ROLE_NOT_FOUND", "Rôle introuvable."));
        Set<String> assigned = rolePermissions.findActivePermissionCodes(role.getRoleCode()).stream().collect(Collectors.toSet());
        Map<String, List<PermissionDto>> grouped = new LinkedHashMap<>();
        permissions.findByActiveTrueOrderByDomainCodeAscPermissionCodeAsc().forEach(permission ->
                grouped.computeIfAbsent(permission.getDomainCode(), ignored -> new ArrayList<>())
                        .add(new PermissionDto(permission.getPermissionCode(), permission.getDescription(),
                                assigned.contains(permission.getPermissionCode()),
                                !ADMIN_ROLE.equals(role.getRoleCode()) ||
                                        !Set.of("UC-062", "UC-063", "UC-064", "UC-069")
                                                .contains(permission.getPermissionCode()))));
        List<PermissionDomainDto> domains = grouped.entrySet().stream()
                .map(entry -> new PermissionDomainDto(entry.getKey(), entry.getValue())).toList();
        return new RolePermissionsDto(role.getRoleCode(), role.getDisplayName(), domains);
    }

    @Transactional
    public RolePermissionsDto updateRolePermissions(Long actorId, String roleCode, UpdateRolePermissionsRequest request) {
        RoleEntity role = roles.lockByRoleCode(roleCode.toUpperCase(Locale.ROOT))
                .orElseThrow(() -> notFound("ROLE_NOT_FOUND", "Rôle introuvable."));
        Set<String> requested = Set.copyOf(request.permissionCodes());
        if (requested.size() != request.permissionCodes().size()) {
            throw badRequest("DUPLICATE_PERMISSION", "La liste contient des permissions en double.");
        }
        Set<String> activeCodes = permissions.findByActiveTrueOrderByDomainCodeAscPermissionCodeAsc().stream()
                .map(PermissionEntity::getPermissionCode).collect(Collectors.toSet());
        if (!activeCodes.containsAll(requested)) throw badRequest("UNKNOWN_PERMISSION", "Une permission est inconnue ou inactive.");
        if (ADMIN_ROLE.equals(role.getRoleCode()) && !requested.containsAll(ADMIN_GUARD_PERMISSIONS)) {
            throw new AdminException(HttpStatus.FORBIDDEN, "ADMIN_GUARD_PERMISSION_REQUIRED",
                    "Les permissions UC-064 et UC-069 doivent rester attribuées au rôle administrateur.");
        }
        Set<String> existing = rolePermissions.findActivePermissionCodes(role.getRoleCode()).stream().collect(Collectors.toSet());
        if (!existing.equals(requested)) {
            rolePermissions.findAllForRole(role.getRoleCode()).stream()
                    .filter(row -> !requested.contains(row.getPermission().getPermissionCode()))
                    .forEach(rolePermissions::delete);
            for (String code : requested) {
                if (!existing.contains(code)) {
                    PermissionEntity permission = permissions.findById(code).orElseThrow();
                    rolePermissions.save(new RolePermissionEntity(role, permission, actorId));
                }
            }
            sessions.revokeAllForRole(role.getRoleCode(), now());
            audit.recordAdministrative(actorId, "ADMIN_ROLE_PERMISSIONS_UPDATED", "ROLE", role.getRoleCode(),
                    safeJson(Map.of("permissionCodes", requested.stream().sorted().toList())));
        }
        return rolePermissionView(role.getRoleCode());
    }

    @Transactional(readOnly = true)
    public List<FinancialAuthorizationDto> financialAuthorizations() {
        return financialAuthorizations.findAllActive().stream().map(this::toFinancialDto).toList();
    }

    @Transactional(readOnly = true)
    public List<FinancialAuthorizationDto> financialAuthorizationHistory(String roleCode) {
        String role = roleCode.toUpperCase(Locale.ROOT);
        if (!roles.existsById(role)) throw notFound("ROLE_NOT_FOUND", "Rôle introuvable.");
        return financialAuthorizations.findHistoryForRole(role).stream().map(this::toFinancialDto).toList();
    }

    @Transactional
    public FinancialAuthorizationDto updateFinancialAuthorization(Long actorId, String roleCode,
            UpdateFinancialAuthorizationRequest request) {
        String normalizedRole = roleCode.toUpperCase(Locale.ROOT);
        RoleEntity role = roles.lockByRoleCode(normalizedRole)
                .orElseThrow(() -> notFound("ROLE_NOT_FOUND", "Rôle introuvable."));
        if (request.maxAmount().compareTo(request.minAmount()) < 0) {
            throw badRequest("INVALID_FINANCIAL_RANGE", "Le plafond doit être supérieur ou égal au minimum.");
        }
        UserEntity actor = users.findById(actorId).orElseThrow(() -> notFound("ACTOR_NOT_FOUND", "Administrateur introuvable."));
        FinancialAuthorizationEntity current = financialAuthorizations.lockActiveForRole(normalizedRole)
                .orElseThrow(() -> notFound("AUTHORIZATION_NOT_FOUND", "Aucune habilitation active n'existe pour ce rôle."));
        OffsetDateTime at = now();
        current.close(at);
        financialAuthorizations.saveAndFlush(current);
        FinancialAuthorizationEntity next = financialAuthorizations.saveAndFlush(new FinancialAuthorizationEntity(
                role, request.minAmount(), request.maxAmount(), request.canValidate(), actor, request.reason().trim(), at));
        audit.recordAdministrative(actorId, "ADMIN_FINANCIAL_AUTHORIZATION_CHANGED", "FINANCIAL_AUTHORIZATION",
                normalizedRole, safeJson(Map.of("minAmount", request.minAmount(), "maxAmount", request.maxAmount(),
                        "canValidate", request.canValidate(), "currencyCode", "MAD")));
        return toFinancialDto(next);
    }

    @Transactional(readOnly = true)
    public List<SystemParameterDto> systemParameters() {
        return systemParameters.findByActiveTrueOrderByParameterKeyAsc().stream()
                .filter(parameter -> !isSecretKey(parameter.getParameterKey())).map(this::toParameterDto).toList();
    }

    @Transactional
    public SystemParameterDto updateSystemParameter(Long actorId, String key, UpdateSystemParameterRequest request) {
        if (isSecretKey(key)) throw badRequest("SECRET_PARAMETER_FORBIDDEN", "Les paramètres secrets ne sont pas modifiables ici.");
        SystemParameterEntity parameter = systemParameters.lockActiveByKey(key)
                .orElseThrow(() -> notFound("PARAMETER_NOT_FOUND", "Paramètre autorisé introuvable."));
        if (parameter.getVersion() != request.expectedVersion()) {
            throw conflict("STALE_PARAMETER_VERSION", "Le paramètre a changé. Rechargez la page.");
        }
        validateParameterValue(parameter.getValueType(), request.value());
        UserEntity actor = users.findById(actorId).orElseThrow(() -> notFound("ACTOR_NOT_FOUND", "Administrateur introuvable."));
        parameter.change(request.value(), actor, now());
        SystemParameterDto result = toParameterDto(systemParameters.saveAndFlush(parameter));
        audit.recordAdministrative(actorId, "ADMIN_SYSTEM_PARAMETER_CHANGED", "SYSTEM_PARAMETER", key,
                safeJson(Map.of("version", result.version(), "valueType", result.valueType())));
        return result;
    }

    @Transactional(readOnly = true)
    public Page<AdminAuditDto> audit(Long actorId, String action, String entityType,
            OffsetDateTime fromAt, OffsetDateTime toAt, int page, int size) {
        if (fromAt != null && toAt != null && !fromAt.isBefore(toAt)) {
            throw badRequest("INVALID_AUDIT_RANGE", "La date de début doit précéder la date de fin.");
        }
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 100));
        return auditLogs.searchAdminAudit(actorId, blankToNull(action), blankToNull(entityType), fromAt, toAt, pageable)
                .map(this::toAuditDto);
    }

    private RoleEntity activeRole(String roleCode) {
        return roles.findByRoleCodeAndActiveTrue(roleCode.toUpperCase(Locale.ROOT))
                .orElseThrow(() -> badRequest("INVALID_ROLE", "Le rôle demandé est inconnu ou inactif."));
    }

    private AdminUserDto toUserDto(UserEntity user) {
        PersonEntity person = user.getPerson();
        return new AdminUserDto(user.getId(), user.getEmail(), user.getFullName(), person.getFirstName(), person.getLastName(),
                person.getProfessionalEmail(),
                person.getProfessionalRegistration(), person.getProfessionalPhone(), person.getProfessionalFunction(),
                person.getProfilePhotoReference(), user.getRole().getRoleCode(), user.isActive(),
                user.isMustChangePassword(), encodeVersion(user.getRowVersion()), user.getCreatedAt(), user.getLastLoginAt());
    }

    private FinancialAuthorizationDto toFinancialDto(FinancialAuthorizationEntity entity) {
        return new FinancialAuthorizationDto(entity.getId(), entity.getRole().getRoleCode(), entity.getMinAmount().toPlainString(),
                entity.getMaxAmount().toPlainString(), entity.getCurrencyCode(), entity.isCanValidate(), entity.isActive(),
                entity.getEffectiveFrom(), entity.getEffectiveTo(), entity.getChangeReason(), encodeVersion(entity.getRowVersion()));
    }

    private SystemParameterDto toParameterDto(SystemParameterEntity entity) {
        return new SystemParameterDto(entity.getParameterKey(), entity.getValueType(), entity.getValueText(),
                entity.getDescription(), entity.getVersion(), entity.getChangedAt());
    }

    private AdminAuditDto toAuditDto(AuditLogEntity event) {
        UserEntity actor = event.getActor();
        return new AdminAuditDto(event.getId(), actor == null ? null : actor.getId(),
                actor == null ? null : actor.getEmail(), event.getActionCode(), event.getEntityType(),
                event.getEntityReference(), event.getOccurredAt(), event.getCorrelationId());
    }

    private void validatePassword(String password) {
        if (password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
            throw badRequest("PASSWORD_TOO_LONG", "Le mot de passe dépasse 72 octets UTF-8.");
        }
    }

    private void validateParameterValue(String type, String value) {
        try {
            switch (type) {
                case "STRING" -> { }
                case "INTEGER" -> Long.parseLong(value);
                case "DECIMAL" -> new BigDecimal(value);
                case "BOOLEAN" -> {
                    if (!"true".equalsIgnoreCase(value) && !"false".equalsIgnoreCase(value)) throw new IllegalArgumentException();
                }
                case "JSON" -> objectMapper.readTree(value);
                default -> throw new IllegalArgumentException();
            }
        } catch (IllegalArgumentException | JsonProcessingException exception) {
            throw badRequest("INVALID_PARAMETER_VALUE", "La valeur ne correspond pas au type du paramètre.");
        }
    }

    private boolean isSecretKey(String key) {
        String normalized = key.toLowerCase(Locale.ROOT);
        return List.of("secret", "password", "passwd", "token", "credential", "smtp", "mail", "private_key",
                        "api_key", "client_key", "connection", "jwt", "mot_de_passe")
                .stream().anyMatch(normalized::contains);
    }

    private String safeJson(Object details) {
        try { return objectMapper.writeValueAsString(details); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Could not serialize audit details", exception); }
    }

    private String encodeVersion(byte[] version) {
        return version == null ? "" : Base64.getEncoder().encodeToString(version);
    }

    private String normalizeEmail(String email) { return email.trim().toLowerCase(Locale.ROOT); }
    private String blankToNull(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    private OffsetDateTime now() { return OffsetDateTime.now(ZoneOffset.UTC); }
    private AdminException notFound(String code, String message) { return new AdminException(HttpStatus.NOT_FOUND, code, message); }
    private AdminException conflict(String code, String message) { return new AdminException(HttpStatus.CONFLICT, code, message); }
    private AdminException badRequest(String code, String message) { return new AdminException(HttpStatus.BAD_REQUEST, code, message); }
}
