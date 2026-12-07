package ma.credit360.modules.simulation.api;

import ma.credit360.modules.simulation.api.dto.CreateSimulationRequest;
import ma.credit360.modules.simulation.api.dto.CreditSimulationDto;
import ma.credit360.modules.simulation.application.CreditSimulationService;
import org.springframework.data.domain.Page;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import jakarta.validation.Valid;

@Validated
@RestController
@RequestMapping("/api/v1/simulations")
public class CreditSimulationController {
    private final CreditSimulationService simulations;

    public CreditSimulationController(CreditSimulationService simulations) { this.simulations = simulations; }

    @PostMapping
    @PreAuthorize("hasAnyRole('CONSEILLER','ADMINISTRATEUR') and hasAuthority('UC-010')")
    public CreditSimulationDto create(@AuthenticationPrincipal Jwt jwt, Authentication authentication,
            @Valid @RequestBody CreateSimulationRequest request) {
        if (request.clientId() != null && !hasAuthority(authentication, "UC-008")) {
            throw new AccessDeniedException("UC-008 is required to associate a client with a simulation");
        }
        boolean advisorScope = hasAuthority(authentication, "ROLE_CONSEILLER");
        return simulations.create(userId(jwt), advisorScope, request.clientId(), request);
    }

    @GetMapping
    @PreAuthorize("hasAuthority('UC-010')")
    public Page<CreditSimulationDto> history(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return simulations.history(userId(jwt), page, size);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('UC-010')")
    public CreditSimulationDto get(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return simulations.get(userId(jwt), id);
    }

    private static Long userId(Jwt jwt) { return Long.valueOf(jwt.getSubject()); }
    private static boolean hasAuthority(Authentication authentication, String authority) {
        return authentication.getAuthorities().stream().anyMatch(granted -> authority.equals(granted.getAuthority()));
    }
}
