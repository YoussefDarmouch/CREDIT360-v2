package ma.credit360.modules.admin.api.dto;

import java.util.List;
import java.util.Map;

public record AdminDashboardDto(long totalUsers, long activeUsers, long inactiveUsers,
                                Map<String, Long> usersByRole, List<AdminAuditDto> recentActivity) { }
