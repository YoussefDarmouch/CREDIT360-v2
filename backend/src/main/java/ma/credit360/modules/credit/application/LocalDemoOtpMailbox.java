package ma.credit360.modules.credit.application;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.AclEntry;
import java.nio.file.attribute.AclEntryPermission;
import java.nio.file.attribute.AclEntryType;
import java.nio.file.attribute.AclFileAttributeView;
import java.nio.file.attribute.PosixFileAttributeView;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import ma.credit360.modules.dossier.application.DossierException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Local-only one-time OTP outbox. The OTP is encrypted at rest and never logged or returned by an API. */
@Component
public class LocalDemoOtpMailbox {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String KEY_FILE = ".mailbox-key";
    private static final String KDF_LABEL = "credit360:local-demo-otp-mailbox:v1";
    private static final String MAC_LABEL = "credit360:local-demo-otp-mailbox:entry:v1:";
    private final Path root;

    public LocalDemoOtpMailbox(@Value("${credit360.signatures.demo-outbox-directory:${user.home}/.credit360/otp-outbox}") String directory) {
        this.root = Path.of(directory).toAbsolutePath().normalize();
    }

    public void store(UUID challengeId, String code, OffsetDateTime expiresAt) {
        Path temporary = null;
        try {
            ensurePrivateDirectory();
            byte[] master = loadOrCreateKey();
            byte[] payload = (expiresAt.toInstant().toEpochMilli() + "|" + code).getBytes(StandardCharsets.US_ASCII);
            byte[] nonce = new byte[16]; RANDOM.nextBytes(nonce);
            byte[] encryptionKey = derive(master, "encryption");
            byte[] authenticationKey = derive(master, "authentication");
            byte[] ciphertext = crypt(Cipher.ENCRYPT_MODE, encryptionKey, nonce, payload);
            byte[] tag = hmac(authenticationKey, authenticatedBytes(challengeId, nonce, ciphertext));
            byte[] entry = ByteBuffer.allocate(nonce.length + ciphertext.length + tag.length)
                    .put(nonce).put(ciphertext).put(tag).array();

            temporary = Files.createTempFile(root, ".otp-", ".tmp");
            makePrivate(temporary, false);
            Files.write(temporary, entry, StandardOpenOption.TRUNCATE_EXISTING, StandardOpenOption.WRITE);
            moveNew(temporary, entryPath(challengeId));
            temporary = null;
            Arrays.fill(master, (byte) 0); Arrays.fill(encryptionKey, (byte) 0);
            Arrays.fill(authenticationKey, (byte) 0); Arrays.fill(payload, (byte) 0);
            Arrays.fill(ciphertext, (byte) 0); Arrays.fill(tag, (byte) 0); Arrays.fill(entry, (byte) 0);
            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override public void afterCompletion(int status) {
                        if (status != STATUS_COMMITTED) remove(challengeId);
                    }
                });
            }
        } catch (IOException | GeneralSecurityException ex) {
            if (temporary != null) try { Files.deleteIfExists(temporary); } catch (IOException ignored) { }
            throw new DossierException(HttpStatus.SERVICE_UNAVAILABLE, "OTP_LOCAL_DELIVERY_FAILED",
                    "La boîte locale sécurisée des codes OTP est indisponible.");
        }
    }

    /** Atomically consumes an entry; intended only for the local PowerShell retrieval utility and tests. */
    public String consume(UUID challengeId) {
        Path claimed = root.resolve(challengeId + ".claimed-" + UUID.randomUUID());
        try {
            Files.move(entryPath(challengeId), claimed, StandardCopyOption.ATOMIC_MOVE);
            makePrivate(claimed, false);
            byte[] entry = Files.readAllBytes(claimed);
            if (entry.length < 16 + 16 + 32) throw new IOException("Invalid local OTP entry.");
            ByteBuffer buffer = ByteBuffer.wrap(entry);
            byte[] nonce = new byte[16]; buffer.get(nonce);
            byte[] tag = new byte[32]; buffer.position(entry.length - tag.length); buffer.get(tag);
            byte[] ciphertext = Arrays.copyOfRange(entry, nonce.length, entry.length - tag.length);
            byte[] master = Files.readAllBytes(root.resolve(KEY_FILE));
            if (master.length != 32) throw new IOException("Invalid local OTP mailbox key.");
            byte[] authenticationKey = derive(master, "authentication");
            byte[] expected = hmac(authenticationKey, authenticatedBytes(challengeId, nonce, ciphertext));
            if (!MessageDigest.isEqual(tag, expected)) throw new IOException("Invalid local OTP entry authentication.");
            byte[] plaintext = crypt(Cipher.DECRYPT_MODE, derive(master, "encryption"), nonce, ciphertext);
            String[] fields = new String(plaintext, StandardCharsets.US_ASCII).split("\\|", -1);
            if (fields.length != 2 || !fields[1].matches("[0-9]{6}")) throw new IOException("Invalid local OTP entry payload.");
            if (Long.parseLong(fields[0]) <= OffsetDateTime.now(ZoneOffset.UTC).toInstant().toEpochMilli())
                throw new DossierException(HttpStatus.GONE, "OTP_EXPIRED", "Le code OTP local a expiré.");
            Arrays.fill(master, (byte) 0); Arrays.fill(authenticationKey, (byte) 0); Arrays.fill(expected, (byte) 0);
            Arrays.fill(plaintext, (byte) 0); Arrays.fill(entry, (byte) 0); Arrays.fill(ciphertext, (byte) 0);
            return fields[1];
        } catch (DossierException ex) {
            throw ex;
        } catch (IOException | GeneralSecurityException | RuntimeException ex) {
            throw new DossierException(HttpStatus.NOT_FOUND, "OTP_LOCAL_ENTRY_UNAVAILABLE",
                    "Aucun code OTP local récupérable n'est disponible pour ce challenge.");
        } finally {
            try { Files.deleteIfExists(claimed); } catch (IOException ignored) { }
        }
    }

    public void remove(UUID challengeId) {
        try { Files.deleteIfExists(entryPath(challengeId)); } catch (IOException ignored) { }
    }

    private Path entryPath(UUID id) { return root.resolve(id + ".otp"); }

    private void ensurePrivateDirectory() throws IOException {
        Files.createDirectories(root);
        makePrivate(root, true);
    }

    private byte[] loadOrCreateKey() throws IOException {
        Path keyPath = root.resolve(KEY_FILE);
        if (Files.exists(keyPath)) {
            makePrivate(keyPath, false);
            byte[] existing = Files.readAllBytes(keyPath);
            if (existing.length != 32) throw new IOException("Invalid local OTP mailbox key.");
            return existing;
        }
        byte[] key = new byte[32]; RANDOM.nextBytes(key);
        Path tempKey = Files.createTempFile(root, ".key-", ".tmp");
        try {
            makePrivate(tempKey, false);
            Files.write(tempKey, key, StandardOpenOption.TRUNCATE_EXISTING, StandardOpenOption.WRITE);
            moveNew(tempKey, keyPath);
            makePrivate(keyPath, false);
            return key;
        } catch (IOException ex) {
            Arrays.fill(key, (byte) 0);
            if (Files.exists(keyPath)) {
                byte[] existing = Files.readAllBytes(keyPath);
                if (existing.length == 32) return existing;
            }
            throw ex;
        } finally { Files.deleteIfExists(tempKey); }
    }

    private static void moveNew(Path source, Path target) throws IOException {
        try { Files.move(source, target, StandardCopyOption.ATOMIC_MOVE); }
        catch (AtomicMoveNotSupportedException ex) { Files.move(source, target); }
    }

    private static void makePrivate(Path path, boolean directory) throws IOException {
        PosixFileAttributeView posix = Files.getFileAttributeView(path, PosixFileAttributeView.class);
        if (posix != null) {
            Files.setPosixFilePermissions(path, PosixFilePermissions.fromString(directory ? "rwx------" : "rw-------"));
            return;
        }
        AclFileAttributeView acl = Files.getFileAttributeView(path, AclFileAttributeView.class);
        if (acl == null) throw new IOException("Private ACLs are not supported for local OTP storage.");
        var owner = Files.getOwner(path);
        AclEntry entry = AclEntry.newBuilder().setType(AclEntryType.ALLOW).setPrincipal(owner)
                .setPermissions(EnumSet.allOf(AclEntryPermission.class)).build();
        acl.setAcl(List.of(entry));
    }

    private static byte[] derive(byte[] master, String purpose) throws GeneralSecurityException {
        return hmac(master, (KDF_LABEL + ":" + purpose).getBytes(StandardCharsets.US_ASCII));
    }

    private static byte[] authenticatedBytes(UUID challengeId, byte[] nonce, byte[] ciphertext) {
        byte[] prefix = (MAC_LABEL + challengeId.toString() + ":").getBytes(StandardCharsets.US_ASCII);
        return ByteBuffer.allocate(prefix.length + nonce.length + ciphertext.length)
                .put(prefix).put(nonce).put(ciphertext).array();
    }

    private static byte[] crypt(int mode, byte[] key, byte[] nonce, byte[] value) throws GeneralSecurityException {
        Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5Padding");
        cipher.init(mode, new SecretKeySpec(key, "AES"), new IvParameterSpec(nonce));
        return cipher.doFinal(value);
    }

    private static byte[] hmac(byte[] key, byte[] value) throws GeneralSecurityException {
        Mac mac = Mac.getInstance("HmacSHA256"); mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return mac.doFinal(value);
    }
}
