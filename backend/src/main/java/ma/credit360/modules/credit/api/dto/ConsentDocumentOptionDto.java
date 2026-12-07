package ma.credit360.modules.credit.api.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ConsentDocumentOptionDto(UUID fileId, String originalName, String requirementLabel, OffsetDateTime uploadedAt) { }
