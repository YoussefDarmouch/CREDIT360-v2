package ma.credit360.modules.dossier.api;

import java.util.List;
import ma.credit360.modules.dossier.api.dto.AnalysisDashboardDto;
import ma.credit360.modules.dossier.api.dto.AnalysisDto;
import ma.credit360.modules.dossier.api.dto.AnalysisRequest;
import ma.credit360.modules.dossier.api.dto.ApplicationDto;
import ma.credit360.modules.dossier.api.dto.ApplicationSummaryDto;
import ma.credit360.modules.dossier.api.dto.ComplementRequest;
import ma.credit360.modules.dossier.api.dto.DecisionAuthorizationDto;
import ma.credit360.modules.dossier.api.dto.DecisionDto;
import ma.credit360.modules.dossier.api.dto.DecisionRequest;
import ma.credit360.modules.dossier.application.DossierService;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/analyses")
public class AnalysisController {
    private final DossierService dossiers;
    public AnalysisController(DossierService dossiers) { this.dossiers = dossiers; }

    @GetMapping("/dashboard")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-060')")
    public AnalysisDashboardDto dashboard(@AuthenticationPrincipal Jwt jwt, Authentication auth) {
        return dossiers.analysisDashboard(userId(jwt), isSupervisor(auth));
    }

    @GetMapping("/a-traiter")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-020')")
    public Page<ApplicationSummaryDto> queue(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) String q, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return dossiers.analysisQueue(userId(jwt), q, "EN_ANALYSE", page, size, false, true);
    }

    @GetMapping("/mes-dossiers")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-020')")
    public Page<ApplicationSummaryDto> mine(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @RequestParam(required = false) String q, @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        boolean supervisor = isSupervisor(auth);
        return dossiers.analysisQueue(userId(jwt), q, status, page, size, !supervisor, false);
    }

    @PostMapping("/dossiers/{reference}/prendre-en-charge")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-021')")
    public ResponseEntity<ApplicationDto> take(@AuthenticationPrincipal Jwt jwt, @PathVariable String reference,
            @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch) {
        ApplicationDto result = dossiers.takeCharge(userId(jwt), reference, ifMatch);
        return versioned(result);
    }

    @PostMapping("/dossiers/{reference}/liberer")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-022')")
    public ResponseEntity<ApplicationDto> release(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @PathVariable String reference, @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch) {
        return versioned(dossiers.releaseCharge(userId(jwt), isSupervisor(auth), reference, ifMatch));
    }

    @GetMapping("/dossiers/{reference}")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-023')")
    public ResponseEntity<ApplicationDto> detail(@AuthenticationPrincipal Jwt jwt, @PathVariable String reference) {
        ApplicationDto result = dossiers.get(userId(jwt), false, reference);
        return ResponseEntity.ok().eTag('"' + result.version() + '"').body(result);
    }

    @GetMapping("/dossiers/{reference}/analyses")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-023')")
    public List<AnalysisDto> history(@AuthenticationPrincipal Jwt jwt, @PathVariable String reference) {
        return dossiers.analysisHistory(userId(jwt), false, reference);
    }

    @PutMapping("/dossiers/{reference}")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-023')")
    public ResponseEntity<ApplicationDto> save(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @PathVariable String reference, @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch,
            @Valid @RequestBody AnalysisRequest request) {
        return versioned(dossiers.saveAnalysis(userId(jwt), isSupervisor(auth), reference, ifMatch, request));
    }

    @PostMapping("/dossiers/{reference}/terminer")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-024')")
    public ResponseEntity<ApplicationDto> complete(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @PathVariable String reference, @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch) {
        return versioned(dossiers.completeAnalysis(userId(jwt), isSupervisor(auth), reference, ifMatch));
    }

    @PostMapping("/dossiers/{reference}/complements")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-025')")
    public ResponseEntity<ApplicationDto> requestComplement(@AuthenticationPrincipal Jwt jwt, Authentication auth, @PathVariable String reference,
            @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch, @Valid @RequestBody ComplementRequest request) {
        return versioned(dossiers.requestComplement(userId(jwt), isSupervisor(auth), reference, ifMatch, request));
    }

    @PostMapping("/dossiers/{reference}/complements/{complementId}/cloturer")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-027')")
    public ResponseEntity<ApplicationDto> closeComplement(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @PathVariable String reference, @PathVariable Long complementId,
            @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch) {
        return versioned(dossiers.closeComplement(userId(jwt), isSupervisor(auth), reference, ifMatch, complementId));
    }

    @GetMapping("/dossiers/{reference}/habilitations")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-028')")
    public DecisionAuthorizationDto authorization(@AuthenticationPrincipal Jwt jwt, Authentication auth, @PathVariable String reference) {
        return dossiers.decisionAuthorization(userId(jwt), isAdvisor(auth), reference);
    }

    @GetMapping("/dossiers/{reference}/decisions")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-028')")
    public List<DecisionDto> decisions(@AuthenticationPrincipal Jwt jwt, Authentication auth, @PathVariable String reference) {
        return dossiers.decisionHistory(userId(jwt), isAdvisor(auth), reference);
    }

    @PostMapping("/dossiers/{reference}/decisions/valider")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-029')")
    public ResponseEntity<ApplicationDto> approve(@AuthenticationPrincipal Jwt jwt, @PathVariable String reference,
            @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch, @Valid @RequestBody DecisionRequest request) {
        return versioned(dossiers.decide(userId(jwt), reference, ifMatch, "VALIDATION", request));
    }

    @PostMapping("/dossiers/{reference}/decisions/refuser")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-030')")
    public ResponseEntity<ApplicationDto> reject(@AuthenticationPrincipal Jwt jwt, @PathVariable String reference,
            @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch, @Valid @RequestBody DecisionRequest request) {
        return versioned(dossiers.decide(userId(jwt), reference, ifMatch, "REFUS", request));
    }

    @PostMapping("/dossiers/{reference}/decisions/escalader")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-033')")
    public ResponseEntity<ApplicationDto> escalate(@AuthenticationPrincipal Jwt jwt, @PathVariable String reference,
            @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch) {
        return versioned(dossiers.escalateDecision(userId(jwt), reference, ifMatch));
    }

    private static ResponseEntity<ApplicationDto> versioned(ApplicationDto dto) {
        return ResponseEntity.ok().eTag('"' + dto.version() + '"').body(dto);
    }
    private static Long userId(Jwt jwt) { return Long.valueOf(jwt.getSubject()); }
    private static boolean isSupervisor(Authentication auth) {
        return auth.getAuthorities().stream().anyMatch(a -> "ROLE_RESPONSABLE".equals(a.getAuthority())
                || "ROLE_ADMINISTRATEUR".equals(a.getAuthority()));
    }
    private static boolean isAdvisor(Authentication auth) {
        return auth.getAuthorities().stream().anyMatch(a -> "ROLE_CONSEILLER".equals(a.getAuthority()));
    }
}
