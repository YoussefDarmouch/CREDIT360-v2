package ma.credit360.modules.client.api;

import java.net.URI;
import ma.credit360.modules.client.api.dto.ClientDto;
import ma.credit360.modules.client.api.dto.CreateClientRequest;
import ma.credit360.modules.client.api.dto.UpdateClientRequest;
import ma.credit360.modules.client.application.ClientService;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import jakarta.validation.Valid;

@Validated
@RestController
@RequestMapping("/api/v1/clients")
public class ClientController {
    private final ClientService clients;

    public ClientController(ClientService clients) { this.clients = clients; }

    @GetMapping
    @PreAuthorize("hasAuthority('UC-008')")
    public Page<ClientDto> search(@AuthenticationPrincipal Jwt jwt, Authentication authentication,
            @RequestParam(required = false) String q, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return clients.search(userId(jwt), advisorScope(authentication), q, page, size);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('UC-008')")
    public ClientDto get(@AuthenticationPrincipal Jwt jwt, Authentication authentication, @PathVariable Long id) {
        return clients.get(userId(jwt), advisorScope(authentication), id);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('CONSEILLER','ADMINISTRATEUR') and hasAuthority('UC-007')")
    public ResponseEntity<ClientDto> create(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateClientRequest request) {
        ClientDto client = clients.create(userId(jwt), request);
        return ResponseEntity.created(URI.create("/api/v1/clients/" + client.id())).body(client);
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAnyRole('CONSEILLER','ADMINISTRATEUR') and hasAuthority('UC-009')")
    public ClientDto update(@AuthenticationPrincipal Jwt jwt, Authentication authentication, @PathVariable Long id,
            @RequestHeader("If-Match") String expectedVersion, @Valid @RequestBody UpdateClientRequest request) {
        return clients.update(userId(jwt), advisorScope(authentication), id, expectedVersion, request);
    }

    private Long userId(Jwt jwt) { return Long.valueOf(jwt.getSubject()); }

    private boolean advisorScope(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_CONSEILLER".equals(authority.getAuthority()));
    }
}
