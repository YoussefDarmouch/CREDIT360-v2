package ma.credit360.security;

import java.util.Base64;

/** JWT mutations for negative security tests only. */
public final class JwtTestTokens {
    private JwtTestTokens() { }

    public static String tamperSignature(String token) {
        String[] parts = token.split("\\.", -1);
        if (parts.length != 3 || parts[2].isEmpty()) {
            throw new IllegalArgumentException("Expected a compact signed JWT");
        }
        byte[] signature = Base64.getUrlDecoder().decode(parts[2]);
        signature[0] ^= 0x01;
        parts[2] = Base64.getUrlEncoder().withoutPadding().encodeToString(signature);
        return String.join(".", parts);
    }
}
