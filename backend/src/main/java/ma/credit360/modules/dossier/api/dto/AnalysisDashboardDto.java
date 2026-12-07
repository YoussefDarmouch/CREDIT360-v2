package ma.credit360.modules.dossier.api.dto;

import java.util.Map;

public record AnalysisDashboardDto(long unassigned, long assignedToMe, long awaitingComplement,
        Map<String, Long> dossiersByStatus) { }
