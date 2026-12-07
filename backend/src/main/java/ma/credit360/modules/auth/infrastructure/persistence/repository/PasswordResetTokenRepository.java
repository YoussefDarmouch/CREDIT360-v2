package ma.credit360.modules.auth.infrastructure.persistence.repository;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PasswordResetTokenEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetTokenEntity, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from PasswordResetTokenEntity t join fetch t.user u join fetch u.role "
            + "where t.tokenDigest = :digest and t.consumedAt is null and t.expiresAt > :now")
    Optional<PasswordResetTokenEntity> lockUsable(@Param("digest") byte[] digest, @Param("now") OffsetDateTime now);

    @Modifying
    @Query("update PasswordResetTokenEntity t set t.consumedAt = :at "
            + "where t.user.id = :userId and t.consumedAt is null")
    int consumeAllForUser(@Param("userId") Long userId, @Param("at") OffsetDateTime at);
}
