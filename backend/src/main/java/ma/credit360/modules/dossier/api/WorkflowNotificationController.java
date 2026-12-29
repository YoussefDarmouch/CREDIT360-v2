package ma.credit360.modules.dossier.api;

import ma.credit360.modules.dossier.api.dto.WorkflowNotificationDto;
import ma.credit360.modules.dossier.application.WorkflowNotificationService;
import org.springframework.data.domain.Page;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/notifications")
public class WorkflowNotificationController {
    private final WorkflowNotificationService notifications;

    public WorkflowNotificationController(WorkflowNotificationService notifications) {
        this.notifications = notifications;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-058')")
    public Page<WorkflowNotificationDto> list(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return notifications.list(userId(jwt), page, size);
    }

    @GetMapping("/unread-count")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-058')")
    public java.util.Map<String, Long> unreadCount(@AuthenticationPrincipal Jwt jwt) {
        return java.util.Map.of("unreadCount", notifications.unreadCount(userId(jwt)));
    }

    @PatchMapping("/{id}/lue")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-059')")
    public WorkflowNotificationDto markRead(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return notifications.markRead(userId(jwt), id);
    }

    private static Long userId(Jwt jwt) { return Long.valueOf(jwt.getSubject()); }
}
