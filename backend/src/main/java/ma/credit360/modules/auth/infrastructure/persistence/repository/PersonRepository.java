package ma.credit360.modules.auth.infrastructure.persistence.repository;

import java.util.Optional;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PersonEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PersonRepository extends JpaRepository<PersonEntity, Long> {
    @Query("select p from PersonEntity p where lower(trim(p.professionalEmail)) = :email")
    Optional<PersonEntity> findByNormalizedEmail(@Param("email") String email);
    @Query("select p from PersonEntity p where upper(trim(p.professionalRegistration)) = :registration")
    Optional<PersonEntity> findByNormalizedRegistration(@Param("registration") String registration);
}
