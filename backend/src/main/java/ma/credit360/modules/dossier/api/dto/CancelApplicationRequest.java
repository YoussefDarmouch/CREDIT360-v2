package ma.credit360.modules.dossier.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for cancelling a draft application (UC-019).
 */
public record CancelApplicationRequest(
        @NotBlank(message = "Le motif d'annulation est obligatoire.")
        @Size(max = 1000, message = "Le motif ne peut pas dépasser 1000 caractères.")
        String reason) {}

