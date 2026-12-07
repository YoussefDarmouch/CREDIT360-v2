package ma.credit360.modules.client;

import java.util.UUID;

/** Test-only random identifiers; never used for application or development data. */
public final class ClientTestIds {
    private ClientTestIds() { }

    /** Returns 24 uppercase hexadecimal characters, leaving room for an eight-character CIN prefix. */
    public static String randomSuffix() {
        return UUID.randomUUID().toString().replace("-", "").substring(0, 24).toUpperCase(java.util.Locale.ROOT);
    }

    public static String nationalId(String prefix, String suffix) {
        if (prefix == null || prefix.length() > 8 || suffix == null || prefix.length() + suffix.length() > 40) {
            throw new IllegalArgumentException("Test CIN fixture exceeds the V002 national_id limit of 40 characters");
        }
        return prefix + suffix;
    }
}
