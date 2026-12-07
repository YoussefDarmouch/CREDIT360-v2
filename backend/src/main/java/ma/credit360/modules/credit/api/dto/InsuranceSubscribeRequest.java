package ma.credit360.modules.credit.api.dto;

import java.util.UUID;
import jakarta.validation.constraints.NotNull;

public record InsuranceSubscribeRequest(@NotNull UUID consentFileId) { }
