package ma.credit360.modules.admin.infrastructure.persistence.repository;

import java.util.List;
import java.util.Optional;
import ma.credit360.modules.admin.infrastructure.persistence.entity.FinancialAuthorizationEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface FinancialAuthorizationRepository extends JpaRepository<FinancialAuthorizationEntity, Long> {
    @Query("select f from FinancialAuthorizationEntity f join fetch f.role where f.active = true order by f.role.roleCode")
    List<FinancialAuthorizationEntity> findAllActive();
    @Query("select f from FinancialAuthorizationEntity f join fetch f.role where f.active = true and f.canValidate = true")
    List<FinancialAuthorizationEntity> findAllActiveValidators();

    @Query("select f from FinancialAuthorizationEntity f join fetch f.role "
            + "where f.active = true and f.canValidate = true and f.role.active = true and f.effectiveFrom <= :at "
            + "and (f.effectiveTo is null or f.effectiveTo > :at)")
    List<FinancialAuthorizationEntity> findEffectiveValidators(@Param("at") java.time.OffsetDateTime at);

    @Query("select f from FinancialAuthorizationEntity f join fetch f.role "
            + "where f.role.roleCode = :roleCode and f.active = true")
    Optional<FinancialAuthorizationEntity> findActiveForRole(@Param("roleCode") String roleCode);

    @Query("select f from FinancialAuthorizationEntity f join fetch f.role "
            + "where f.role.roleCode = :roleCode and f.active = true and f.role.active = true and f.effectiveFrom <= :at "
            + "and (f.effectiveTo is null or f.effectiveTo > :at)")
    Optional<FinancialAuthorizationEntity> findEffectiveForRole(@Param("roleCode") String roleCode,
            @Param("at") java.time.OffsetDateTime at);

    @Query("select f from FinancialAuthorizationEntity f join fetch f.role "
            + "where f.role.roleCode = :roleCode order by f.effectiveFrom desc")
    List<FinancialAuthorizationEntity> findHistoryForRole(@Param("roleCode") String roleCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select f from FinancialAuthorizationEntity f join fetch f.role "
            + "where f.role.roleCode = :roleCode and f.active = true")
    Optional<FinancialAuthorizationEntity> lockActiveForRole(@Param("roleCode") String roleCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select f from FinancialAuthorizationEntity f join fetch f.role "
            + "where f.role.roleCode = :roleCode and f.active = true and f.role.active = true "
            + "and f.effectiveFrom <= :at and (f.effectiveTo is null or f.effectiveTo > :at)")
    Optional<FinancialAuthorizationEntity> lockEffectiveForRole(@Param("roleCode") String roleCode,
            @Param("at") java.time.OffsetDateTime at);
}
