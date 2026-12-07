package ma.credit360.modules.auth.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.Base64;
import ma.credit360.security.JwtTestTokens;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwsHeader;

class JwtKeyConfigurationTest {
    private final JwtKeyConfiguration configuration = new JwtKeyConfiguration();
    private final String key = Base64.getEncoder().encodeToString(new byte[32]);

    @Test
    void acceptsSignedTokensWithExpectedIssuerAndRejectsExpiredOrWrongSignature() {
        var encoder = configuration.jwtEncoder(configuration.jwtSecretKey(key));
        var decoder = configuration.jwtDecoder(configuration.jwtSecretKey(key), "credit360-test");
        String valid = encode(encoder, Instant.now().plusSeconds(600), "credit360-test");
        String expired = encode(encoder, Instant.now().minusSeconds(120), "credit360-test");
        String wrongIssuer = encode(encoder, Instant.now().plusSeconds(600), "other-issuer");
        byte[] otherKey = new byte[32];
        otherKey[0] = 1;
        var otherDecoder = configuration.jwtDecoder(configuration.jwtSecretKey(Base64.getEncoder().encodeToString(otherKey)),
                "credit360-test");

        assertThat(decoder.decode(valid).getClaimAsString("token_use")).isEqualTo("access");
        assertThatThrownBy(() -> decoder.decode(JwtTestTokens.tamperSignature(valid)))
                .isInstanceOf(JwtException.class);
        assertThatThrownBy(() -> decoder.decode(expired)).isInstanceOf(JwtException.class);
        assertThatThrownBy(() -> decoder.decode(wrongIssuer)).isInstanceOf(JwtException.class);
        assertThatThrownBy(() -> otherDecoder.decode(valid)).isInstanceOf(JwtException.class);
    }

    @Test
    void refusesJwtKeysShorterThan256Bits() {
        String weakKey = Base64.getEncoder().encodeToString(new byte[31]);

        assertThatThrownBy(() -> configuration.jwtSecretKey(weakKey))
                .isInstanceOf(IllegalStateException.class);
    }

    private String encode(org.springframework.security.oauth2.jwt.JwtEncoder encoder,
                          Instant expiresAt, String issuer) {
        Instant issuedAt = expiresAt.isAfter(Instant.now())
                ? Instant.now().minusSeconds(1) : expiresAt.minusSeconds(600);
        var claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .subject("42")
                .issuedAt(issuedAt)
                .expiresAt(expiresAt)
                .claim("sid", "bd500425-e15e-4c1a-a627-dd69389a567b")
                .claim("token_use", "access")
                .build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }
}
