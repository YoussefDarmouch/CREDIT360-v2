package ma.credit360.modules.dossier.application;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.UUID;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.StoredFileEntity;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Component
public class PrivateFileStorage {
    public record StoredContent(StoredFileEntity metadata, Path location) { }
    private final Path root;

    public PrivateFileStorage(@Value("${credit360.storage.directory:./var/credit360-files}") String directory) {
        this.root = Path.of(directory).toAbsolutePath().normalize();
    }

    public StoredContent store(VerifiedUpload upload) {
        UUID id = UUID.randomUUID();
        Path target = pathFor(id.toString());
        try {
            Files.createDirectories(root);
            Files.write(target, upload.content());
        } catch (IOException ex) {
            throw new DossierException(org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR,
                    "FILE_STORAGE_FAILED", "Le stockage privé du fichier est indisponible.");
        }
        byte[] hash = sha256(upload.content());
        StoredFileEntity metadata = new StoredFileEntity(id, id.toString(), upload.originalName(), upload.mediaType(),
                upload.content().length, hash, OffsetDateTime.now(ZoneOffset.UTC));
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) deleteQuietly(target);
                }
            });
        }
        return new StoredContent(metadata, target);
    }

    public byte[] read(StoredFileEntity file) {
        try {
            byte[] bytes = Files.readAllBytes(pathFor(file.getStorageKey()));
            if (bytes.length != file.getSizeBytes() || !MessageDigest.isEqual(sha256(bytes), file.getSha256())) {
                throw new DossierException(org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR,
                        "FILE_INTEGRITY_FAILURE", "L'intégrité du fichier stocké n'a pas pu être vérifiée.");
            }
            return bytes;
        } catch (IOException ex) {
            throw new DossierException(org.springframework.http.HttpStatus.NOT_FOUND,
                    "FILE_CONTENT_UNAVAILABLE", "Le contenu du fichier est indisponible.");
        }
    }

    public void deleteQuietly(Path path) {
        try { Files.deleteIfExists(path); } catch (IOException ignored) { /* orphan cleanup is operational */ }
    }

    private Path pathFor(String key) {
        if (key == null || !key.matches("[0-9a-fA-F-]{36}")) {
            throw new DossierException(org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR,
                    "INVALID_STORAGE_KEY", "La référence de stockage du fichier est invalide.");
        }
        Path path = root.resolve(key).normalize();
        if (!path.startsWith(root)) throw new DossierException(org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR,
                "INVALID_STORAGE_KEY", "La référence de stockage du fichier est invalide.");
        return path;
    }

    private static byte[] sha256(byte[] bytes) {
        try { return MessageDigest.getInstance("SHA-256").digest(bytes); }
        catch (NoSuchAlgorithmException ex) { throw new IllegalStateException("SHA-256 is required by the JDK", ex); }
    }
}
