package ma.credit360.modules.dossier.application;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
public class UploadContentValidator {
    public static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final byte[] PNG = {(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a};

    public VerifiedUpload validate(String suppliedName, byte[] bytes) {
        if (bytes == null || bytes.length == 0) throw bad("Le fichier est vide.");
        if (bytes.length > MAX_BYTES) throw new DossierException(HttpStatus.PAYLOAD_TOO_LARGE, "FILE_TOO_LARGE", "Le fichier dépasse la taille maximale de 5 Mio.");
        String name = safeName(suppliedName);
        String lower = name.toLowerCase(Locale.ROOT);
        String detected;
        if (startsWith(bytes, "%PDF-".getBytes(StandardCharsets.US_ASCII))) detected = "application/pdf";
        else if (bytes.length >= 3 && (bytes[0] & 0xff) == 0xff && (bytes[1] & 0xff) == 0xd8 && (bytes[2] & 0xff) == 0xff) detected = "image/jpeg";
        else if (startsWith(bytes, PNG)) detected = "image/png";
        else throw bad("Le contenu du fichier ne correspond pas à un PDF, JPG ou PNG valide.");

        boolean extensionMatches = detected.equals("application/pdf") ? lower.endsWith(".pdf")
                : detected.equals("image/jpeg") ? (lower.endsWith(".jpg") || lower.endsWith(".jpeg"))
                : lower.endsWith(".png");
        if (!extensionMatches) throw bad("L'extension du fichier ne correspond pas à son contenu.");
        return new VerifiedUpload(name, detected, bytes);
    }

    private static boolean startsWith(byte[] value, byte[] prefix) {
        if (value.length < prefix.length) return false;
        for (int i = 0; i < prefix.length; i++) if (value[i] != prefix[i]) return false;
        return true;
    }

    private static String safeName(String supplied) {
        if (supplied == null || supplied.isBlank()) throw bad("Le nom du fichier est obligatoire.");
        String basename = supplied.replace('\\', '/');
        basename = basename.substring(basename.lastIndexOf('/') + 1).replaceAll("[\\p{Cntrl}]", "").trim();
        if (basename.isEmpty() || basename.length() > 255 || basename.equals(".") || basename.equals("..")) throw bad("Le nom du fichier est invalide.");
        return basename;
    }

    private static DossierException bad(String message) {
        return new DossierException(HttpStatus.BAD_REQUEST, "INVALID_FILE_CONTENT", message);
    }
}
