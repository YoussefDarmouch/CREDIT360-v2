package ma.credit360.modules.dossier.api.dto;

import jakarta.validation.constraints.Size;

public record AnalysisRequest(@Size(max = 10000) String observations) { }
