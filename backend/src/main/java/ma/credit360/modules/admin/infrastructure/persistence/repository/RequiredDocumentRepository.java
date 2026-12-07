package ma.credit360.modules.admin.infrastructure.persistence.repository;

import java.util.List;
import java.util.Optional;
import ma.credit360.modules.admin.infrastructure.persistence.entity.RequiredDocumentEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface RequiredDocumentRepository extends JpaRepository<RequiredDocumentEntity, Long> {
    List<RequiredDocumentEntity> findByProductCodeOrderByDisplayOrderAscIdAsc(String productCode);
    List<RequiredDocumentEntity> findByProductCodeAndActiveTrueOrderByDisplayOrderAscIdAsc(String productCode);
    Optional<RequiredDocumentEntity> findByIdAndProductCode(Long id, String productCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from RequiredDocumentEntity d where d.id = :id and d.productCode = :code")
    Optional<RequiredDocumentEntity> lockForProduct(@Param("id") Long id, @Param("code") String code);
}
