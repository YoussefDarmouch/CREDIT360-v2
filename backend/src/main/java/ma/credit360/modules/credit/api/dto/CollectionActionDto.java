package ma.credit360.modules.credit.api.dto;

import java.time.OffsetDateTime;

public record CollectionActionDto(long id, String type, String reason, OffsetDateTime occurredAt) { }
