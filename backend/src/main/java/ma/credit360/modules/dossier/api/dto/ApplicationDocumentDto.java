package ma.credit360.modules.dossier.api.dto;

import java.time.OffsetDateTime;

public record ApplicationDocumentDto(Long id, Long requirementId, String originalName, String mediaType,
        Long sizeBytes, OffsetDateTime uploadedAt) { }
