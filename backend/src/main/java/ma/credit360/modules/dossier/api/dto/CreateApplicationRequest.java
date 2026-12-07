package ma.credit360.modules.dossier.api.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record CreateApplicationRequest(@NotNull @Positive Long clientId, @NotNull @Positive Long simulationId) { }
