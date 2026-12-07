package ma.credit360.modules.dossier.api.dto;

import java.util.List;
import java.util.Map;

public record AdvisorDashboardDto(long accessibleClients, long totalApplications,
        Map<String, Long> applicationsByStatus, List<ApplicationSummaryDto> recentlyUpdated) { }
