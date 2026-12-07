package ma.credit360.modules.auth.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PasswordResetTokenEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PersonEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.SessionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.PasswordResetTokenRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RolePermissionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.SessionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserPermissionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailSendException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;

class AuthServiceTest {
    private UserRepository users;
    private SessionRepository sessions;
    private PasswordResetTokenRepository resetTokens;
    private RolePermissionRepository rolePermissions;
    private org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;
    private JwtEncoder jwtEncoder;
    private PasswordResetMailer mailer;
    private AuditService audit;
    private AuthService service;
    private UserEntity activeUser;
    private RoleEntity analystRole;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        sessions = mock(SessionRepository.class);
        resetTokens = mock(PasswordResetTokenRepository.class);
        rolePermissions = mock(RolePermissionRepository.class);
        passwordEncoder = mock(org.springframework.security.crypto.password.PasswordEncoder.class);
        jwtEncoder = mock(JwtEncoder.class);
        mailer = mock(PasswordResetMailer.class);
        audit = mock(AuditService.class);
        when(passwordEncoder.encode(anyString())).thenReturn("encoded-value");
        Jwt jwt = mock(Jwt.class);
        when(jwt.getTokenValue()).thenReturn("test-access-token");
        when(jwtEncoder.encode(any(JwtEncoderParameters.class))).thenReturn(jwt);
        service = new AuthService(users, sessions, resetTokens,
                new EffectivePermissionService(rolePermissions, mock(UserPermissionRepository.class)), passwordEncoder,
                jwtEncoder, mailer, audit, java.time.Duration.ofMinutes(10), java.time.Duration.ofDays(7),
                java.time.Duration.ofMinutes(30), "credit360-test", "http://localhost:4200/reset-password");
        analystRole = mock(RoleEntity.class);
        when(analystRole.isActive()).thenReturn(true);
        when(analystRole.getRoleCode()).thenReturn("ANALYSTE");
        activeUser = mock(UserEntity.class);
        when(activeUser.getId()).thenReturn(42L);
        when(activeUser.getEmail()).thenReturn("analyste@example.test");
        when(activeUser.getFullName()).thenReturn("Compte analyste de test");
        when(activeUser.getPerson()).thenReturn(PersonEntity.legacy("analyste@example.test", "Compte analyste de test"));
        when(activeUser.getPasswordHash()).thenReturn("bcrypt-hash");
        when(activeUser.getRole()).thenReturn(analystRole);
        when(activeUser.isActive()).thenReturn(true);
        when(rolePermissions.findActivePermissionCodes("ANALYSTE")).thenReturn(List.of("UC-005", "UC-020"));
        when(sessions.save(any(SessionEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void loginCreatesHashedRefreshSessionAndLoadsPermissionsFromTheRepository() {
        when(users.findByNormalizedEmail("analyste@example.test")).thenReturn(Optional.of(activeUser));
        when(passwordEncoder.matches("correct password", "bcrypt-hash")).thenReturn(true);

        IssuedTokens tokens = service.login(" Analyste@Example.Test ", "correct password");

        assertThat(tokens.response().accessToken()).isEqualTo("test-access-token");
        assertThat(tokens.response().user().role()).isEqualTo("analyste");
        assertThat(tokens.response().user().permissions()).containsExactly("UC-005", "UC-020");
        assertThat(tokens.refreshToken()).isNotBlank();
        verify(sessions).save(argThat(session -> session.getTokenDigest().length == 32
                && !java.util.Arrays.equals(session.getTokenDigest(), tokens.refreshToken().getBytes(java.nio.charset.StandardCharsets.UTF_8))));
        verify(audit).record(org.mockito.ArgumentMatchers.eq(42L),
                org.mockito.ArgumentMatchers.eq("AUTH_LOGIN_SUCCEEDED"), anyString());
    }

    @Test
    void administrativeTemporaryPasswordRestrictsInitialSessionToPasswordChangeAndLogout() {
        when(activeUser.isMustChangePassword()).thenReturn(true);
        when(users.findByNormalizedEmail("analyste@example.test")).thenReturn(Optional.of(activeUser));
        when(passwordEncoder.matches("temporary password", "bcrypt-hash")).thenReturn(true);

        IssuedTokens tokens = service.login("analyste@example.test", "temporary password");

        assertThat(tokens.response().user().mustChangePassword()).isTrue();
        assertThat(tokens.response().user().permissions()).containsExactly("UC-002", "UC-006");
        verify(rolePermissions, never()).findActivePermissionCodes("ANALYSTE");
    }

    @Test
    void invalidCredentialsReturn401WithoutCreatingASession() {
        when(users.findByNormalizedEmail("unknown@example.test")).thenReturn(Optional.empty());
        when(passwordEncoder.matches(anyString(), anyString())).thenReturn(false);

        assertThatThrownBy(() -> service.login("unknown@example.test", "incorrect"))
                .isInstanceOf(AuthException.class)
                .satisfies(error -> assertThat(((AuthException) error).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
        verify(sessions, never()).save(any(SessionEntity.class));
        verify(audit).record(null, "AUTH_LOGIN_FAILED", null);
    }

    @Test
    void disabledAccountCannotLoginEvenWhenThePasswordMatches() {
        UserEntity disabled = mock(UserEntity.class);
        when(disabled.getPasswordHash()).thenReturn("bcrypt-hash");
        when(disabled.isActive()).thenReturn(false);
        when(disabled.getRole()).thenReturn(analystRole);
        when(users.findByNormalizedEmail("analyste@example.test")).thenReturn(Optional.of(disabled));
        when(passwordEncoder.matches("correct password", "bcrypt-hash")).thenReturn(true);

        assertThatThrownBy(() -> service.login("analyste@example.test", "correct password"))
                .isInstanceOf(AuthException.class);
        verify(sessions, never()).save(any(SessionEntity.class));
    }

    @Test
    void refreshRotatesTheOpaqueTokenDigestAndReturnsANewAccessToken() {
        SessionEntity session = mock(SessionEntity.class);
        when(session.getUser()).thenReturn(activeUser);
        when(session.getId()).thenReturn(java.util.UUID.randomUUID());
        when(sessions.lockActiveByDigest(any(byte[].class), any(OffsetDateTime.class))).thenReturn(Optional.of(session));

        IssuedTokens tokens = service.refresh("old-opaque-refresh-token");

        assertThat(tokens.response().accessToken()).isEqualTo("test-access-token");
        assertThat(tokens.refreshToken()).isNotEqualTo("old-opaque-refresh-token");
        verify(session).rotate(argThat(digest -> digest.length == 32));
        verify(audit).record(42L, "AUTH_TOKEN_REFRESHED", session.getId().toString());
    }

    @Test
    void refreshRejectsAnExpiredOrReplayedToken() {
        when(sessions.lockActiveByDigest(any(byte[].class), any(OffsetDateTime.class))).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.refresh("expired-or-replayed"))
                .isInstanceOf(AuthException.class)
                .satisfies(error -> assertThat(((AuthException) error).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    void logoutRevokesOnlyTheCurrentSession() {
        java.util.UUID sessionId = java.util.UUID.randomUUID();
        SessionEntity session = mock(SessionEntity.class);
        when(sessions.findActive(eq(sessionId), eq(42L), any(OffsetDateTime.class)))
                .thenReturn(Optional.of(session));

        service.logout(42L, sessionId);

        verify(session).revoke(any(OffsetDateTime.class));
        verify(audit).record(42L, "AUTH_LOGOUT", sessionId.toString());
    }

    @Test
    void changePasswordVerifiesOldPasswordAndRevokesSessions() {
        when(users.findById(42L)).thenReturn(Optional.of(activeUser));
        when(passwordEncoder.matches("current password", "bcrypt-hash")).thenReturn(true);

        service.changePassword(42L, "current password", "a sufficiently long passphrase");

        verify(activeUser).changePassword(eq("encoded-value"), any(OffsetDateTime.class));
        verify(sessions).revokeAllForUser(eq(42L), any(OffsetDateTime.class));
        verify(audit).record(42L, "AUTH_PASSWORD_CHANGED", null);
    }

    @Test
    void changePasswordRejectsAnIncorrectCurrentPasswordWithoutMutation() {
        when(users.findById(42L)).thenReturn(Optional.of(activeUser));
        when(passwordEncoder.matches("wrong", "bcrypt-hash")).thenReturn(false);

        assertThatThrownBy(() -> service.changePassword(42L, "wrong", "a sufficiently long passphrase"))
                .isInstanceOf(AuthException.class);

        verify(activeUser, never()).changePassword(anyString(), any(OffsetDateTime.class));
        verify(sessions, never()).revokeAllForUser(any(), any());
    }

    @Test
    void forgotPasswordDoesNotRevealUnknownAddressesAndStoresOnlyADigestForKnownUsers() {
        when(users.findByNormalizedEmail("missing@example.test")).thenReturn(Optional.empty());
        service.requestPasswordReset("missing@example.test");
        verify(mailer, never()).send(anyString(), anyString());

        when(users.findByNormalizedEmail("analyste@example.test")).thenReturn(Optional.of(activeUser));
        service.requestPasswordReset("analyste@example.test");
        org.mockito.ArgumentCaptor<PasswordResetTokenEntity> token = org.mockito.ArgumentCaptor.forClass(PasswordResetTokenEntity.class);
        verify(resetTokens).save(token.capture());
        assertThat(token.getValue()).isNotNull();
        verify(mailer).send(org.mockito.ArgumentMatchers.eq("analyste@example.test"),
                org.mockito.ArgumentMatchers.argThat(url -> url.startsWith("http://localhost:4200/reset-password?token=")));
        verify(audit).record(null, "AUTH_PASSWORD_RESET_REQUESTED", null);
        verify(audit).record(42L, "AUTH_PASSWORD_RESET_REQUESTED", null);
    }

    @Test
    void expiredResetTokenDoesNotChangePasswordOrRevokeSessions() {
        when(resetTokens.lockUsable(any(byte[].class), any(OffsetDateTime.class))).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.resetPassword("expired-token", "new long passphrase"))
                .isInstanceOf(AuthException.class)
                .satisfies(error -> assertThat(((AuthException) error).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        verify(sessions, never()).revokeAllForUser(any(), any());
    }

    @Test
    void resetConsumesOneTimeTokenChangesPasswordAndRevokesSessions() {
        PasswordResetTokenEntity token = mock(PasswordResetTokenEntity.class);
        when(token.getUser()).thenReturn(activeUser);
        when(resetTokens.lockUsable(any(byte[].class), any(OffsetDateTime.class))).thenReturn(Optional.of(token));

        service.resetPassword("valid-token", "a sufficiently long passphrase");

        verify(token).consume(any(OffsetDateTime.class));
        verify(activeUser).changePassword(eq("encoded-value"), any(OffsetDateTime.class));
        verify(sessions).revokeAllForUser(org.mockito.ArgumentMatchers.eq(42L), any(OffsetDateTime.class));
    }

    @Test
    void consumedResetTokenCannotBeUsedAgain() {
        PasswordResetTokenEntity token = mock(PasswordResetTokenEntity.class);
        when(token.getUser()).thenReturn(activeUser);
        when(resetTokens.lockUsable(any(byte[].class), any(OffsetDateTime.class)))
                .thenReturn(Optional.of(token), Optional.empty());

        service.resetPassword("single-use-token", "a sufficiently long passphrase");

        assertThatThrownBy(() -> service.resetPassword("single-use-token", "another long passphrase"))
                .isInstanceOf(AuthException.class);
        verify(token, times(1)).consume(any(OffsetDateTime.class));
        verify(sessions, times(1)).revokeAllForUser(org.mockito.ArgumentMatchers.eq(42L), any(OffsetDateTime.class));
    }

    @Test
    void mailFailureKeepsTheForgotPasswordResponseGenericAndConsumesTheUnsentToken() {
        when(users.findByNormalizedEmail("analyste@example.test")).thenReturn(Optional.of(activeUser));
        org.mockito.Mockito.doThrow(new MailSendException("local SMTP unavailable"))
                .when(mailer).send(anyString(), anyString());

        service.requestPasswordReset("analyste@example.test");

        verify(resetTokens, times(2)).consumeAllForUser(org.mockito.ArgumentMatchers.eq(42L), any(OffsetDateTime.class));
        verify(audit).record(42L, "AUTH_PASSWORD_RESET_DELIVERY_FAILED", null);
    }

    @Test
    void bcryptHashesAreNotStoredAsPlainTextAndCanBeVerified() {
        var bcrypt = new BCryptPasswordEncoder();
        String raw = "a long local passphrase";
        String hash = bcrypt.encode(raw);
        assertThat(hash).startsWith("$2").isNotEqualTo(raw);
        assertThat(bcrypt.matches(raw, hash)).isTrue();
        assertThat(bcrypt.matches("wrong", hash)).isFalse();
    }
}
