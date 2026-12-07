package ma.credit360.modules.dossier.api.dto;

import java.util.List;

public record ApplicationRequirementDto(Long id, String label, boolean required, boolean complete,
        List<ApplicationDocumentDto> documents) { }
