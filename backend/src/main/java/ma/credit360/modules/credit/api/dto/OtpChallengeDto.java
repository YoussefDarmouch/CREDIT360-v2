package ma.credit360.modules.credit.api.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record OtpChallengeDto(UUID challengeId, OffsetDateTime expiresAt, String deliveryMode) { }
