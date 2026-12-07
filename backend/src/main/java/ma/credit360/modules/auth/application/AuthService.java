package ma.credit360.modules.auth.application;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import ma.credit360.modules.auth.api.dto.AuthResponse;
import ma.credit360.modules.auth.api.dto.AuthUserDto;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PasswordResetTokenEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.SessionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.PasswordResetTokenRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.SessionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final UserRepository users;
    private final SessionRepository sessions;
    private final PasswordResetTokenRepository resetTokens;
    private final EffectivePermissionService effectivePermissions;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;
    private final PasswordResetMailer resetMailer;
    private final AuditService audit;
    private final Duration accessTtl;
    private final Duration refreshTtl;
    private final Duration resetTtl;
    private final String jwtIssuer;
    private final String resetBaseUrl;
    private final String dummyPasswordHash;

    public AuthService(UserRepository users, SessionRepository sessions,
                       PasswordResetTokenRepository resetTokens, EffectivePermissionService effectivePermissions,
                       PasswordEncoder passwordEncoder, JwtEncoder jwtEncoder, PasswordResetMailer resetMailer,
                       AuditService audit,
                       @Value("${credit360.security.access-token-ttl:PT10M}") Duration accessTtl,
                       @Value("${credit360.security.refresh-token-ttl:P7D}") Duration refreshTtl,
                       @Value("${credit360.security.reset-token-ttl:PT30M}") Duration resetTtl,
                       @Value("${credit360.security.issuer:credit360-v2}") String jwtIssuer,
                       @Value("${credit360.security.password-reset-base-url}") String resetBaseUrl) {
        this.users = users;
        this.sessions = sessions;
        this.resetTokens = resetTokens;
        this.effectivePermissions = effectivePermissions;
        this.passwordEncoder = passwordEncoder;
        this.jwtEncoder = jwtEncoder;
        this.resetMailer = resetMailer;
        this.audit = audit;
        this.accessTtl = accessTtl;
        this.refreshTtl = refreshTtl;
        this.resetTtl = resetTtl;
        this.jwtIssuer = jwtIssuer;
        this.resetBaseUrl = resetBaseUrl;
        this.dummyPasswordHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @Transactional
    public IssuedTokens login(String email, String password) {
        String normalizedEmail = normalizeEmail(email);
        UserEntity user = users.findByNormalizedEmail(normalizedEmail).orElse(null);
        boolean passwordMatches = passwordEncoder.matches(password, user == null ? dummyPasswordHash : user.getPasswordHash());
        if (user == null || !user.isActive() || !user.getRole().isActive() || !passwordMatches) {
            audit.record(null, "AUTH_LOGIN_FAILED", null);
            throw new AuthException(org.springframework.http.HttpStatus.UNAUTHORIZED,
                    "INVALID_CREDENTIALS", "Identifiants invalides");
        }

        OffsetDateTime now = now();
        user.markSuccessfulLogin(now);
        UUID sessionId = UUID.randomUUID();
        String refreshToken = randomToken();
        sessions.save(new SessionEntity(sessionId, user, digest(refreshToken), now, now.plus(refreshTtl)));
        audit.record(user.getId(), "AUTH_LOGIN_SUCCEEDED", sessionId.toString());
        return issue(user, sessionId, refreshToken, Instant.now());
    }

    @Transactional(noRollbackFor = AuthException.class)
    public IssuedTokens refresh(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw unauthorized();
        }
        OffsetDateTime now = now();
        SessionEntity session = sessions.lockActiveByDigest(digest(rawRefreshToken), now).orElseThrow(this::unauthorized);
        UserEntity user = session.getUser();
        if (!user.isActive() || !user.getRole().isActive()) {
            session.revoke(now);
            throw unauthorized();
        }
        String rotatedToken = randomToken();
        session.rotate(digest(rotatedToken));
        audit.record(user.getId(), "AUTH_TOKEN_REFRESHED", session.getId().toString());
        return issue(user, session.getId(), rotatedToken, Instant.now());
    }

    @Transactional
    public void logout(Long userId, UUID sessionId) {
        OffsetDateTime now = now();
        sessions.findActive(sessionId, userId, now).ifPresent(session -> {
            session.revoke(now);
            audit.record(userId, "AUTH_LOGOUT", sessionId.toString());
        });
    }

    @Transactional(readOnly = true)
    public AuthUserDto profile(Long userId) {
        UserEntity user = users.findById(userId).filter(UserEntity::isActive).orElseThrow(this::unauthorized);
        return userDto(user);
    }

    @Transactional
    public void changePassword(Long userId, String currentPassword, String newPassword) {
        UserEntity user = users.findById(userId).filter(UserEntity::isActive).orElseThrow(this::unauthorized);
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new AuthException(org.springframework.http.HttpStatus.BAD_REQUEST,
                    "CURRENT_PASSWORD_INVALID", "Le mot de passe actuel est incorrect");
        }
        validatePasswordBytes(newPassword);
        OffsetDateTime now = now();
        user.changePassword(passwordEncoder.encode(newPassword), now);
        sessions.revokeAllForUser(userId, now);
        audit.record(userId, "AUTH_PASSWORD_CHANGED", null);
    }

    @Transactional
    public void requestPasswordReset(String email) {
        OffsetDateTime now = now();
        UserEntity user = users.findByNormalizedEmail(normalizeEmail(email)).filter(UserEntity::isActive).orElse(null);
        if (user == null) {
            audit.record(null, "AUTH_PASSWORD_RESET_REQUESTED", null);
            return;
        }
        resetTokens.consumeAllForUser(user.getId(), now);
        String rawToken = randomToken();
        resetTokens.save(new PasswordResetTokenEntity(UUID.randomUUID(), user, digest(rawToken), now, now.plus(resetTtl)));
        audit.record(user.getId(), "AUTH_PASSWORD_RESET_REQUESTED", null);
        try {
            String separator = resetBaseUrl.contains("?") ? "&" : "?";
            resetMailer.send(user.getEmail(), resetBaseUrl + separator + "token="
                    + java.net.URLEncoder.encode(rawToken, StandardCharsets.UTF_8));
        } catch (MailException exception) {
            resetTokens.consumeAllForUser(user.getId(), now());
            audit.record(user.getId(), "AUTH_PASSWORD_RESET_DELIVERY_FAILED", null);
        }
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        validatePasswordBytes(newPassword);
        OffsetDateTime now = now();
        PasswordResetTokenEntity token = resetTokens.lockUsable(digest(rawToken), now)
                .orElseThrow(() -> new AuthException(org.springframework.http.HttpStatus.BAD_REQUEST,
                        "RESET_TOKEN_INVALID", "Le lien de réinitialisation est invalide ou expiré"));
        UserEntity user = token.getUser();
        if (!user.isActive()) {
            throw new AuthException(org.springframework.http.HttpStatus.BAD_REQUEST,
                    "RESET_TOKEN_INVALID", "Le lien de réinitialisation est invalide ou expiré");
        }
        token.consume(now);
        resetTokens.consumeAllForUser(user.getId(), now);
        user.changePassword(passwordEncoder.encode(newPassword), now);
        sessions.revokeAllForUser(user.getId(), now);
        audit.record(user.getId(), "AUTH_PASSWORD_RESET_SUCCEEDED", null);
    }

    private IssuedTokens issue(UserEntity user, UUID sessionId, String refreshToken, Instant issuedAt) {
        Instant expiresAt = issuedAt.plus(accessTtl);
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(jwtIssuer)
                .subject(user.getId().toString())
                .issuedAt(issuedAt)
                .expiresAt(expiresAt)
                .claim("sid", sessionId.toString())
                .claim("token_use", "access")
                .build();
        String accessToken = jwtEncoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        AuthResponse response = new AuthResponse(accessToken, "Bearer", accessTtl.toSeconds(), userDto(user));
        return new IssuedTokens(response, refreshToken);
    }

    private AuthUserDto userDto(UserEntity user) {
        List<String> permissions = effectivePermissions.forUser(user);
        return new AuthUserDto(user.getId(), user.getEmail(), user.getFullName(),
                user.getRole().getRoleCode().toLowerCase(java.util.Locale.ROOT), permissions,
                user.isMustChangePassword(), user.getPerson().getFirstName(), user.getPerson().getLastName(),
                user.getPerson().getProfessionalRegistration(), user.getPerson().getProfessionalPhone(),
                user.getPerson().getProfessionalFunction(), user.getPerson().getProfilePhotoReference(),
                user.getLastLoginAt());
    }

    private AuthException unauthorized() {
        return new AuthException(org.springframework.http.HttpStatus.UNAUTHORIZED,
                "UNAUTHENTICATED", "Authentification requise");
    }

    private static OffsetDateTime now() { return OffsetDateTime.now(ZoneOffset.UTC); }
    private static String normalizeEmail(String email) { return email.trim().toLowerCase(java.util.Locale.ROOT); }

    private static String randomToken() {
        byte[] token = new byte[32];
        RANDOM.nextBytes(token);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(token);
    }

    private static byte[] digest(String token) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    private static void validatePasswordBytes(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new AuthException(org.springframework.http.HttpStatus.BAD_REQUEST,
                    "PASSWORD_TOO_LONG", "Le mot de passe dépasse la longueur maximale autorisée");
        }
    }
}
