package ma.credit360.modules.dossier.api;

import ma.credit360.modules.dossier.api.dto.AdvisorDashboardDto;
import ma.credit360.modules.dossier.application.DossierService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/dashboard")
public class AdvisorDashboardController {
    private final DossierService dossiers;
    public AdvisorDashboardController(DossierService dossiers) { this.dossiers = dossiers; }

    @GetMapping
    @PreAuthorize("hasRole('CONSEILLER') and hasAuthority('UC-060')")
    public AdvisorDashboardDto dashboard(@AuthenticationPrincipal Jwt jwt) {
        return dossiers.advisorDashboard(Long.valueOf(jwt.getSubject()));
    }
}
