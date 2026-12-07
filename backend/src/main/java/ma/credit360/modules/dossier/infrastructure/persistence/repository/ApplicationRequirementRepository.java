package ma.credit360.modules.dossier.infrastructure.persistence.repository;

import java.util.List;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.ApplicationRequirementEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ApplicationRequirementRepository extends JpaRepository<ApplicationRequirementEntity, Long> {
    List<ApplicationRequirementEntity> findByApplicationIdOrderByIdAsc(Long applicationId);
    @Query(value = "SELECT r.id FROM dbo.application_requirements r WHERE r.application_id=:applicationId "
            + "AND r.required_snapshot=1 AND NOT EXISTS (SELECT 1 FROM dbo.submitted_documents d "
            + "JOIN dbo.stored_files f ON f.id=d.file_id WHERE d.application_id=r.application_id "
            + "AND d.requirement_id=r.id AND d.removed_at IS NULL AND f.scan_status=N'READY')", nativeQuery = true)
    List<Long> missingRequiredIds(@Param("applicationId") Long applicationId);
}
