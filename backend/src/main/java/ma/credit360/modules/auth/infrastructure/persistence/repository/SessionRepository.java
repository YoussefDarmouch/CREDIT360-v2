package ma.credit360.modules.auth.infrastructure.persistence.repository;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import ma.credit360.modules.auth.infrastructure.persistence.entity.SessionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface SessionRepository extends JpaRepository<SessionEntity, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from SessionEntity s join fetch s.user u join fetch u.role "
            + "where s.tokenDigest = :digest and s.revokedAt is null and s.expiresAt > :now")
    Optional<SessionEntity> lockActiveByDigest(@Param("digest") byte[] digest, @Param("now") OffsetDateTime now);

    @Query("select s from SessionEntity s join fetch s.user u join fetch u.role "
            + "where s.id = :id and u.id = :userId and s.revokedAt is null and s.expiresAt > :now")
    Optional<SessionEntity> findActive(@Param("id") UUID id, @Param("userId") Long userId,
                                      @Param("now") OffsetDateTime now);

    @Modifying
    @Query("update SessionEntity s set s.revokedAt = :at where s.user.id = :userId and s.revokedAt is null")
    int revokeAllForUser(@Param("userId") Long userId, @Param("at") OffsetDateTime at);

    @Modifying
    @Query("update SessionEntity s set s.revokedAt = :at "
            + "where s.user.role.roleCode = :roleCode and s.revokedAt is null")
    int revokeAllForRole(@Param("roleCode") String roleCode, @Param("at") OffsetDateTime at);
}
