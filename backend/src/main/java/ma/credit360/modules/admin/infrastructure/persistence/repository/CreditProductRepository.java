package ma.credit360.modules.admin.infrastructure.persistence.repository;

import java.util.List;
import java.util.Optional;
import ma.credit360.modules.admin.infrastructure.persistence.entity.CreditProductEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface CreditProductRepository extends JpaRepository<CreditProductEntity, String> {
    @Query("select p from CreditProductEntity p where (:active is null or p.active = :active) "
            + "and (:family is null or lower(p.familyCode) = lower(:family)) "
            + "and (:query is null or lower(p.productCode) like lower(concat('%', :query, '%')) "
            + "or lower(p.label) like lower(concat('%', :query, '%'))) order by p.label, p.productCode")
    List<CreditProductEntity> search(@Param("query") String query, @Param("family") String family,
            @Param("active") Boolean active);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from CreditProductEntity p where p.productCode = :code")
    Optional<CreditProductEntity> lockByCode(@Param("code") String code);
}
