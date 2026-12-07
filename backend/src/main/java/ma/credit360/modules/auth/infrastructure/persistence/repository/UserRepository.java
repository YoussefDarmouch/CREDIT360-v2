package ma.credit360.modules.auth.infrastructure.persistence.repository;

import java.util.Optional;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface UserRepository extends JpaRepository<UserEntity, Long> {
    @Query("select u from UserEntity u join fetch u.role join fetch u.person p where lower(trim(p.professionalEmail)) = :email")
    Optional<UserEntity> findByNormalizedEmail(@Param("email") String normalizedEmail);

    @Query("select count(u) > 0 from UserEntity u where u.role.roleCode = :roleCode and u.active = true")
    boolean existsActiveUserWithRole(@Param("roleCode") String roleCode);

    @EntityGraph(attributePaths = {"role", "person"})
    @Query(value = "select u from UserEntity u where "
            + "(:query is null or lower(u.person.professionalEmail) like lower(concat('%', :query, '%')) "
            + "or lower(u.person.firstName) like lower(concat('%', :query, '%')) "
            + "or lower(u.person.lastName) like lower(concat('%', :query, '%')) "
            + "or lower(u.person.legacyDisplayName) like lower(concat('%', :query, '%'))) "
            + "and (:roleCode is null or u.role.roleCode = :roleCode) "
            + "and (:active is null or u.active = :active)",
            countQuery = "select count(u) from UserEntity u where "
                    + "(:query is null or lower(u.person.professionalEmail) like lower(concat('%', :query, '%')) "
                    + "or lower(u.person.firstName) like lower(concat('%', :query, '%')) "
                    + "or lower(u.person.lastName) like lower(concat('%', :query, '%')) "
                    + "or lower(u.person.legacyDisplayName) like lower(concat('%', :query, '%'))) "
                    + "and (:roleCode is null or u.role.roleCode = :roleCode) "
                    + "and (:active is null or u.active = :active)")
    Page<UserEntity> searchForAdministration(@Param("query") String query,
            @Param("roleCode") String roleCode, @Param("active") Boolean active, Pageable pageable);

    long countByActiveTrue();
    long countByActiveFalse();
    long countByRole_RoleCode(String roleCode);

    long countByRole_RoleCodeAndActiveTrue(String roleCode);

    @EntityGraph(attributePaths = {"role", "person"})
    java.util.List<UserEntity> findByRole_RoleCodeAndActiveTrueAndRole_ActiveTrue(String roleCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from UserEntity u join fetch u.role join fetch u.person where u.id = :id")
    Optional<UserEntity> lockById(@Param("id") Long id);
}
