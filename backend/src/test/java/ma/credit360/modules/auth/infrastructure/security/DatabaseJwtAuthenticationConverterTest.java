package ma.credit360.modules.auth.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

class DatabaseJwtAuthenticationConverterTest {
    private AuthenticationAuthorityService authorities;
    private DatabaseJwtAuthenticationConverter converter;
    private UUID sessionId;

    @BeforeEach
    void setUp() {
        authorities = mock(AuthenticationAuthorityService.class);
        converter = new DatabaseJwtAuthenticationConverter(authorities);
        sessionId = UUID.randomUUID();
    }

    @Test
    void delegatesDatabaseAuthorityResolutionAndBuildsTheAuthentication() {
        when(authorities.loadAuthorities(sessionId, 42L)).thenReturn(List.of("ROLE_ANALYSTE", "UC-005"));

        var authentication = converter.convert(token("access"));

        assertThat(authentication.getAuthorities())
                .contains(new SimpleGrantedAuthority("ROLE_ANALYSTE"), new SimpleGrantedAuthority("UC-005"));
        assertThat(authentication.getName()).isEqualTo("42");
        verify(authorities).loadAuthorities(sessionId, 42L);
    }

    @Test
    void preservesTheRestrictedTemporaryPasswordAuthoritiesFromTheDatabaseService() {
        when(authorities.loadAuthorities(sessionId, 42L)).thenReturn(
                List.of("ROLE_CONSEILLER", "PASSWORD_CHANGE_REQUIRED", "UC-002", "UC-006"));

        var authentication = converter.convert(token("access"));

        assertThat(authentication.getAuthorities()).contains(
                new SimpleGrantedAuthority("PASSWORD_CHANGE_REQUIRED"),
                new SimpleGrantedAuthority("UC-002"), new SimpleGrantedAuthority("UC-006"));
        assertThat(authentication.getAuthorities()).doesNotContain(new SimpleGrantedAuthority("UC-005"));
    }

    @Test
    void rejectsRevokedSessionsAndNonAccessTokens() {
        when(authorities.loadAuthorities(sessionId, 42L))
                .thenThrow(new BadCredentialsException("Session is no longer active"));

        assertThatThrownBy(() -> converter.convert(token("access")))
                .isInstanceOf(BadCredentialsException.class);
        assertThatThrownBy(() -> converter.convert(token("refresh")))
                .isInstanceOf(BadCredentialsException.class);
        verify(authorities).loadAuthorities(sessionId, 42L);
    }

    @Test
    void rejectsMalformedSubjectOrSessionClaimsWithoutQueryingTheDatabase() {
        Jwt malformed = Jwt.withTokenValue("test-token").header("alg", "HS256")
                .subject("not-a-user-id").claim("sid", "not-a-session-id")
                .claim("token_use", "access").issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(600)).build();

        assertThatThrownBy(() -> converter.convert(malformed)).isInstanceOf(BadCredentialsException.class);
        verifyNoInteractions(authorities);
    }

    private Jwt token(String tokenUse) {
        Instant now = Instant.now();
        return Jwt.withTokenValue("test-token")
                .header("alg", "HS256")
                .subject("42")
                .claim("sid", sessionId.toString())
                .claim("token_use", tokenUse)
                .issuedAt(now)
                .expiresAt(now.plusSeconds(600))
                .build();
    }
}
