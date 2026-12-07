package ma.credit360.modules.auth.infrastructure.security;

import java.util.List;
import java.util.UUID;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Component
public class DatabaseJwtAuthenticationConverter implements Converter<Jwt, JwtAuthenticationToken> {
    private static final Logger log = LoggerFactory.getLogger(DatabaseJwtAuthenticationConverter.class);
    private final AuthenticationAuthorityService authorities;

    public DatabaseJwtAuthenticationConverter(AuthenticationAuthorityService authorities) {
        this.authorities = authorities;
    }

    @Override
    public JwtAuthenticationToken convert(Jwt jwt) {
        if (!"access".equals(jwt.getClaimAsString("token_use"))) {
            throw new BadCredentialsException("Token is not an access token");
        }
        final Long userId;
        final UUID sessionId;
        try {
            userId = Long.valueOf(jwt.getSubject());
            sessionId = UUID.fromString(jwt.getClaimAsString("sid"));
        } catch (RuntimeException exception) {
            throw new BadCredentialsException("Invalid authentication token claims", exception);
        }

        // This Spring service is invoked through its transaction proxy. Unexpected persistence errors propagate
        // as server errors instead of being misreported as invalid credentials.
        List<String> authorityNames = authorities.loadAuthorities(sessionId, userId);
        var grantedAuthorities = authorityNames.stream().map(SimpleGrantedAuthority::new).toList();
        log.debug("JWT accepted after database authority resolution: {}", authorityNames);
        return new JwtAuthenticationToken(jwt, grantedAuthorities, userId.toString());
    }
}
