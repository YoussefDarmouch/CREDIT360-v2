package ma.credit360.modules.dossier.infrastructure.persistence.repository;

import java.util.List;
import java.util.Optional;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.CreditApplicationEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CreditApplicationRepository extends JpaRepository<CreditApplicationEntity, Long> {
    interface ApplicationRow {
        Long getId(); String getReference(); Long getClientId(); String getClientName(); String getProductCode();
        String getProductLabel(); String getStatusCode(); java.math.BigDecimal getRequestedAmount();
        Integer getDurationMonths(); microsoft.sql.DateTimeOffset getCreatedAt(); microsoft.sql.DateTimeOffset getUpdatedAt();
    }
    interface StatusCount { String getStatusCode(); Long getTotal(); }

    @Query(value = "SELECT a.id AS id, a.reference AS reference, a.client_id AS clientId, "
            + "CONCAT(c.first_name, N' ', c.last_name) AS clientName, a.product_code AS productCode, "
            + "a.product_label_snapshot AS productLabel, a.status_code AS statusCode, a.requested_amount AS requestedAmount, "
            + "a.duration_months AS durationMonths, a.created_at AS createdAt, a.updated_at AS updatedAt "
            + "FROM dbo.credit_applications a JOIN dbo.clients c ON c.id=a.client_id WHERE "
            + "(:restricted=0 OR a.created_by_user_id=:actorId) AND (:status IS NULL OR a.status_code=:status) "
            + "AND (:query IS NULL OR LOWER(a.reference) LIKE :query OR LOWER(c.first_name) LIKE :query "
            + "OR LOWER(c.last_name) LIKE :query OR LOWER(c.national_id) LIKE :query) "
            + "ORDER BY a.updated_at DESC, a.id DESC",
            countQuery = "SELECT COUNT(*) FROM dbo.credit_applications a JOIN dbo.clients c ON c.id=a.client_id WHERE "
                    + "(:restricted=0 OR a.created_by_user_id=:actorId) AND (:status IS NULL OR a.status_code=:status) "
                    + "AND (:query IS NULL OR LOWER(a.reference) LIKE :query OR LOWER(c.first_name) LIKE :query "
                    + "OR LOWER(c.last_name) LIKE :query OR LOWER(c.national_id) LIKE :query)", nativeQuery = true)
    Page<ApplicationRow> search(@Param("actorId") Long actorId, @Param("restricted") boolean restricted,
            @Param("status") String status, @Param("query") String query, Pageable pageable);

    @Query(value = "SELECT a.id AS id, a.reference AS reference, a.client_id AS clientId, "
            + "CONCAT(c.first_name, N' ', c.last_name) AS clientName, a.product_code AS productCode, "
            + "a.product_label_snapshot AS productLabel, a.status_code AS statusCode, a.requested_amount AS requestedAmount, "
            + "a.duration_months AS durationMonths, a.created_at AS createdAt, a.updated_at AS updatedAt "
            + "FROM dbo.credit_applications a JOIN dbo.clients c ON c.id=a.client_id WHERE "
            + "(:assignedOnly=0 OR a.assigned_analyst_user_id=:actorId) "
            + "AND (:unassignedOnly=0 OR (a.status_code=N'EN_ANALYSE' AND a.assigned_analyst_user_id IS NULL)) "
            + "AND (:status IS NULL OR a.status_code=:status) "
            + "AND (:query IS NULL OR LOWER(a.reference) LIKE :query OR LOWER(c.first_name) LIKE :query "
            + "OR LOWER(c.last_name) LIKE :query OR LOWER(c.national_id) LIKE :query) "
            + "ORDER BY a.updated_at DESC, a.id DESC",
            countQuery = "SELECT COUNT(*) FROM dbo.credit_applications a JOIN dbo.clients c ON c.id=a.client_id WHERE "
                    + "(:assignedOnly=0 OR a.assigned_analyst_user_id=:actorId) "
                    + "AND (:unassignedOnly=0 OR (a.status_code=N'EN_ANALYSE' AND a.assigned_analyst_user_id IS NULL)) "
                    + "AND (:status IS NULL OR a.status_code=:status) "
                    + "AND (:query IS NULL OR LOWER(a.reference) LIKE :query OR LOWER(c.first_name) LIKE :query "
                    + "OR LOWER(c.last_name) LIKE :query OR LOWER(c.national_id) LIKE :query)", nativeQuery = true)
    Page<ApplicationRow> searchAnalysis(@Param("actorId") Long actorId, @Param("assignedOnly") boolean assignedOnly,
            @Param("unassignedOnly") boolean unassignedOnly, @Param("status") String status,
            @Param("query") String query, Pageable pageable);

    @Query(value = "SELECT a.* FROM dbo.credit_applications a WITH (UPDLOCK, ROWLOCK) WHERE a.reference=:reference "
            + "AND (:restricted=0 OR a.created_by_user_id=:actorId)", nativeQuery = true)
    Optional<CreditApplicationEntity> lockAccessible(@Param("reference") String reference,
            @Param("actorId") Long actorId, @Param("restricted") boolean restricted);

    Optional<CreditApplicationEntity> findByReferenceAndCreatedByUserId(String reference, Long createdByUserId);
    Optional<CreditApplicationEntity> findByReference(String reference);

    @Query("select a from CreditApplicationEntity a where (:restricted=false or a.createdByUserId=:actorId) order by a.updatedAt desc")
    List<CreditApplicationEntity> recent(@Param("actorId") Long actorId, @Param("restricted") boolean restricted,
            Pageable pageable);

    long countByCreatedByUserId(Long userId);
    long countByCreatedByUserIdAndStatusCode(Long userId, String statusCode);
    long countByStatusCodeAndAssignedAnalystUserIdIsNull(String statusCode);
    long countByAssignedAnalystUserIdAndStatusCodeIn(Long analystUserId, List<String> statusCodes);
    long countByAssignedAnalystUserIdIsNotNullAndStatusCodeIn(List<String> statusCodes);
    long countByStatusCode(String statusCode);

    @Query("select a.statusCode as statusCode, count(a.id) as total from CreditApplicationEntity a "
            + "where a.createdByUserId=:userId group by a.statusCode")
    List<StatusCount> countsByStatus(@Param("userId") Long userId);

    @Query("select a.statusCode as statusCode, count(a.id) as total from CreditApplicationEntity a group by a.statusCode")
    List<StatusCount> countsByStatusAll();
}
