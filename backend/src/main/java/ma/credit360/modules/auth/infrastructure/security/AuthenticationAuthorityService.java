package ma.credit360.modules.auth.infrastructure.security;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import ma.credit360.modules.auth.infrastructure.persistence.entity.SessionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.application.EffectivePermissionService;
import ma.credit360.modules.auth.infrastructure.persistence.repository.SessionRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Loads the database-backed authentication state while its JPA persistence context is open. */
@Service
public class AuthenticationAuthorityService {
    private final SessionRepository sessions;
    private final EffectivePermissionService effectivePermissions;

    public AuthenticationAuthorityService(SessionRepository sessions, EffectivePermissionService effectivePermissions) {
        this.sessions = sessions;
        this.effectivePermissions = effectivePermissions;
    }

    @Transactional(readOnly = true)
    public List<String> loadAuthorities(UUID sessionId, Long userId) {
        SessionEntity session = sessions.findActive(sessionId, userId, OffsetDateTime.now(ZoneOffset.UTC))
                .orElseThrow(() -> new BadCredentialsException("Session is no longer active"));
        // findActive uses JOIN FETCH for both associations; access remains inside this transaction as well.
        UserEntity user = session.getUser();
        var role = user.getRole();
        if (!user.isActive() || !role.isActive()) {
            throw new BadCredentialsException("Account is no longer active");
        }

        List<String> authorities = new ArrayList<>();
        authorities.add("ROLE_" + role.getRoleCode());
        if (user.isMustChangePassword()) {
            authorities.add("PASSWORD_CHANGE_REQUIRED");
        }
        authorities.addAll(effectivePermissions.forUser(user));
        return List.copyOf(authorities);
    }
}
