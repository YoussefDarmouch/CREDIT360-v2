package ma.credit360.modules.dossier.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "stored_files", schema = "dbo")
public class StoredFileEntity {
    @Id @Column(nullable = false) private UUID id;
    @Column(name = "storage_key", nullable = false, length = 400) private String storageKey;
    @Column(name = "original_name", nullable = false, length = 255) private String originalName;
    @Column(name = "media_type", nullable = false, length = 120) private String mediaType;
    @Column(name = "size_bytes", nullable = false) private long sizeBytes;
    @JdbcTypeCode(SqlTypes.BINARY)
    @Column(name = "sha256", nullable = false, length = 32, columnDefinition = "binary(32)") private byte[] sha256;
    @Column(name = "scan_status", nullable = false, length = 20) private String scanStatus;
    @Column(name = "created_at", nullable = false) private OffsetDateTime createdAt;
    protected StoredFileEntity() { }
    public StoredFileEntity(UUID id, String key, String name, String type, long size, byte[] hash, OffsetDateTime at) {
        this.id = id; this.storageKey = key; this.originalName = name; this.mediaType = type;
        this.sizeBytes = size; this.sha256 = hash; this.scanStatus = "READY"; this.createdAt = at;
    }
    public UUID getId() { return id; }
    public String getStorageKey() { return storageKey; }
    public String getOriginalName() { return originalName; }
    public String getMediaType() { return mediaType; }
    public long getSizeBytes() { return sizeBytes; }
    public byte[] getSha256() { return sha256 == null ? null : sha256.clone(); }
    public String getScanStatus() { return scanStatus; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
