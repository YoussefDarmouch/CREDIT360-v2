package ma.credit360.modules.credit.api.dto;

import java.time.OffsetDateTime;

public record ContractDto(long documentId, int revision, String sha256, OffsetDateTime generatedAt) { }
