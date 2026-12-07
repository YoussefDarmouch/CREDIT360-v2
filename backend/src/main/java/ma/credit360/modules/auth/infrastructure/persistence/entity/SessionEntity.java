package ma.credit360.modules.auth.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "sessions", schema = "dbo")
public class SessionEntity {
    @Id
    @Column(name = "id", nullable = false, columnDefinition = "uniqueidentifier")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    @JdbcTypeCode(SqlTypes.BINARY)
    @Column(name = "token_digest", nullable = false, length = 32, columnDefinition = "binary(32)")
    private byte[] tokenDigest;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "expires_at", nullable = false)
    private OffsetDateTime expiresAt;

    @Column(name = "revoked_at")
    private OffsetDateTime revokedAt;

    protected SessionEntity() { }
    public SessionEntity(UUID id, UserEntity user, byte[] tokenDigest, OffsetDateTime createdAt, OffsetDateTime expiresAt) {
        this.id = id;
        this.user = user;
        this.tokenDigest = tokenDigest;
        this.createdAt = createdAt;
        this.expiresAt = expiresAt;
    }
    public UUID getId() { return id; }
    public UserEntity getUser() { return user; }
    public byte[] getTokenDigest() { return tokenDigest; }
    public OffsetDateTime getExpiresAt() { return expiresAt; }
    public OffsetDateTime getRevokedAt() { return revokedAt; }
    public void rotate(byte[] digest) { this.tokenDigest = digest; }
    public void revoke(OffsetDateTime at) { this.revokedAt = at; }
}
