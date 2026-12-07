package ma.credit360.modules.admin.infrastructure.persistence.repository;

import java.util.List;
import java.util.Optional;
import ma.credit360.modules.admin.infrastructure.persistence.entity.SystemParameterEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface SystemParameterRepository extends JpaRepository<SystemParameterEntity, String> {
    List<SystemParameterEntity> findByActiveTrueOrderByParameterKeyAsc();
    Optional<SystemParameterEntity> findByParameterKeyAndActiveTrue(String parameterKey);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from SystemParameterEntity p where p.parameterKey = :key and p.active = true")
    Optional<SystemParameterEntity> lockActiveByKey(@Param("key") String key);
}
