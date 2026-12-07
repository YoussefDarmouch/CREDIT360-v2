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
@Table(name = "password_reset_tokens", schema = "dbo")
public class PasswordResetTokenEntity {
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

    @Column(name = "consumed_at")
    private OffsetDateTime consumedAt;

    protected PasswordResetTokenEntity() { }
    public PasswordResetTokenEntity(UUID id, UserEntity user, byte[] tokenDigest,
                                    OffsetDateTime createdAt, OffsetDateTime expiresAt) {
        this.id = id;
        this.user = user;
        this.tokenDigest = tokenDigest;
        this.createdAt = createdAt;
        this.expiresAt = expiresAt;
    }
    public UserEntity getUser() { return user; }
    public void consume(OffsetDateTime at) { this.consumedAt = at; }
}
