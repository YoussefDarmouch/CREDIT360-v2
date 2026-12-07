package ma.credit360.modules.client.infrastructure.persistence.repository;

import java.util.Optional;
import ma.credit360.modules.client.infrastructure.persistence.entity.ClientEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClientRepository extends JpaRepository<ClientEntity, Long> {
    @Query(value = "SELECT COUNT(*) FROM dbo.clients c WHERE (:restricted = 0 OR c.created_by_user_id = :actorId OR EXISTS "
            + "(SELECT 1 FROM dbo.credit_applications a WHERE a.client_id = c.id AND a.created_by_user_id = :actorId))", nativeQuery = true)
    long countAccessible(@Param("actorId") Long actorId, @Param("restricted") boolean restricted);

    @Query(value = "SELECT c.* FROM dbo.clients c WHERE "
            + "(:restricted = 0 OR c.created_by_user_id = :actorId OR EXISTS "
            + "(SELECT 1 FROM dbo.credit_applications a WHERE a.client_id = c.id AND a.created_by_user_id = :actorId)) "
            + "AND (:query IS NULL OR LOWER(c.national_id) LIKE :query OR LOWER(c.first_name) LIKE :query "
            + "OR LOWER(c.last_name) LIKE :query) ORDER BY c.last_name, c.first_name, c.id",
            countQuery = "SELECT COUNT(*) FROM dbo.clients c WHERE "
                    + "(:restricted = 0 OR c.created_by_user_id = :actorId OR EXISTS "
                    + "(SELECT 1 FROM dbo.credit_applications a WHERE a.client_id = c.id AND a.created_by_user_id = :actorId)) "
                    + "AND (:query IS NULL OR LOWER(c.national_id) LIKE :query OR LOWER(c.first_name) LIKE :query "
                    + "OR LOWER(c.last_name) LIKE :query)", nativeQuery = true)
    Page<ClientEntity> searchAccessible(@Param("actorId") Long actorId, @Param("restricted") boolean restricted,
            @Param("query") String query, Pageable pageable);

    @Query(value = "SELECT c.* FROM dbo.clients c WHERE c.id = :id AND "
            + "(:restricted = 0 OR c.created_by_user_id = :actorId OR EXISTS "
            + "(SELECT 1 FROM dbo.credit_applications a WHERE a.client_id = c.id AND a.created_by_user_id = :actorId))",
            nativeQuery = true)
    Optional<ClientEntity> findAccessible(@Param("id") Long id, @Param("actorId") Long actorId,
            @Param("restricted") boolean restricted);

    @Query(value = "SELECT c.* FROM dbo.clients c WITH (UPDLOCK, ROWLOCK) WHERE c.id = :id AND "
            + "(:restricted = 0 OR c.created_by_user_id = :actorId OR EXISTS "
            + "(SELECT 1 FROM dbo.credit_applications a WHERE a.client_id = c.id AND a.created_by_user_id = :actorId))",
            nativeQuery = true)
    Optional<ClientEntity> lockAccessible(@Param("id") Long id, @Param("actorId") Long actorId,
            @Param("restricted") boolean restricted);

    @Query(value = "SELECT COUNT(*) FROM dbo.clients c WHERE UPPER(LTRIM(RTRIM(c.national_id))) = :nationalId",
            nativeQuery = true)
    long countByNormalizedNationalId(@Param("nationalId") String nationalId);
}
