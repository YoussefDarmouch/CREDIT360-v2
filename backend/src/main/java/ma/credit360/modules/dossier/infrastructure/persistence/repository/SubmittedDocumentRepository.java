package ma.credit360.modules.dossier.infrastructure.persistence.repository;

import java.util.List;
import java.util.Optional;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.SubmittedDocumentEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SubmittedDocumentRepository extends JpaRepository<SubmittedDocumentEntity, Long> {
    interface DocumentRow {
        Long getId(); Long getRequirementId(); String getOriginalName(); String getMediaType();
        Long getSizeBytes(); microsoft.sql.DateTimeOffset getUploadedAt();
    }
    Optional<SubmittedDocumentEntity> findByIdAndApplicationIdAndRemovedAtIsNull(Long id, Long applicationId);
    List<SubmittedDocumentEntity> findByApplicationIdOrderByUploadedAtDesc(Long applicationId);
    @Query(value = "SELECT d.id AS id, d.requirement_id AS requirementId, f.original_name AS originalName, "
            + "f.media_type AS mediaType, f.size_bytes AS sizeBytes, d.uploaded_at AS uploadedAt "
            + "FROM dbo.submitted_documents d JOIN dbo.stored_files f ON f.id=d.file_id "
            + "WHERE d.application_id=:applicationId AND d.removed_at IS NULL AND f.scan_status=N'READY' "
            + "ORDER BY d.uploaded_at DESC, d.id DESC", nativeQuery = true)
    List<DocumentRow> activeDocuments(@Param("applicationId") Long applicationId);
}
