package ma.credit360.modules.credit.api;

import java.net.URI;
import java.util.List;
import ma.credit360.modules.credit.api.dto.ContractDto;
import ma.credit360.modules.credit.api.dto.CreditDto;
import ma.credit360.modules.credit.api.dto.InstallmentDto;
import ma.credit360.modules.credit.api.dto.OtpChallengeDto;
import ma.credit360.modules.credit.api.dto.OtpConfirmationRequest;
import ma.credit360.modules.credit.api.dto.SignatureConfirmationDto;
import ma.credit360.modules.credit.api.dto.SignatureStatusDto;
import ma.credit360.modules.credit.application.CreditLifecycleService;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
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
@RequestMapping("/api/v1")
public class CreditLifecycleController {
    private final CreditLifecycleService lifecycle;
    public CreditLifecycleController(CreditLifecycleService lifecycle) { this.lifecycle = lifecycle; }

    @PostMapping("/dossiers/{reference}/contrat")
    @PreAuthorize("hasRole('CONSEILLER') and hasAuthority('UC-034')")
    public ResponseEntity<ContractDto> generate(@AuthenticationPrincipal Jwt jwt, Authentication authentication,
            @PathVariable String reference) {
        ContractDto result = lifecycle.generateContract(userId(jwt), advisor(authentication), reference);
        return ResponseEntity.created(URI.create("/api/v1/dossiers/" + reference + "/contrat" )).body(result);
    }

    @GetMapping("/dossiers/{reference}/contrat")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-013')")
    public ResponseEntity<ByteArrayResource> download(@AuthenticationPrincipal Jwt jwt, Authentication authentication,
            @PathVariable String reference) {
        var file = lifecycle.currentContract(userId(jwt), advisor(authentication), reference);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(file.name(), java.nio.charset.StandardCharsets.UTF_8).build().toString())
                .body(new ByteArrayResource(file.bytes()));
    }

    @GetMapping("/dossiers/{reference}/signatures")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-013')")
    public SignatureStatusDto signatures(@AuthenticationPrincipal Jwt jwt, Authentication authentication,
            @PathVariable String reference) {
        return lifecycle.signatureStatus(userId(jwt), advisor(authentication), reference);
    }

    @PostMapping("/dossiers/{reference}/signatures/{signer}/otp")
    @PreAuthorize("hasAnyRole('CONSEILLER','RESPONSABLE') and hasAuthority('UC-035')")
    public ResponseEntity<OtpChallengeDto> issueOtp(@AuthenticationPrincipal Jwt jwt, Authentication authentication,
            @PathVariable String reference, @PathVariable String signer, jakarta.servlet.http.HttpServletRequest request) {
        boolean loopback = false;
        try { loopback = java.net.InetAddress.getByName(request.getRemoteAddr()).isLoopbackAddress(); } catch (java.net.UnknownHostException ignored) { }
        return ResponseEntity.accepted().body(lifecycle.issueChallenge(userId(jwt), advisor(authentication), reference, signer, loopback));
    }

    @PostMapping("/signatures/confirm")
    @PreAuthorize("hasAnyRole('CONSEILLER','RESPONSABLE') and hasAuthority('UC-036')")
    public ResponseEntity<SignatureConfirmationDto> confirmStaff(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody OtpConfirmationRequest request) {
        return confirmResult(lifecycle.confirm(userId(jwt), request.challengeId(), request.code(), false));
    }

    /** Capability endpoint: the UUID challenge and one-time code are required; no staff session is accepted as client identity. */
    @PostMapping("/signatures/client/confirm")
    public ResponseEntity<SignatureConfirmationDto> confirmClient(@Valid @RequestBody OtpConfirmationRequest request) {
        return confirmResult(lifecycle.confirm(null, request.challengeId(), request.code(), true));
    }

    @PostMapping("/dossiers/{reference}/mise-en-place")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-037')")
    public CreditDto putInPlace(@AuthenticationPrincipal Jwt jwt, Authentication authentication,
            @PathVariable String reference, @RequestHeader("Idempotency-Key") String idempotencyKey) {
        return lifecycle.putInPlace(userId(jwt), advisor(authentication), reference, idempotencyKey);
    }

    @GetMapping("/credits")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-038')")
    public List<CreditDto> credits(@AuthenticationPrincipal Jwt jwt, Authentication authentication) {
        return lifecycle.listCredits(userId(jwt), advisor(authentication));
    }

    @GetMapping("/credits/{reference}/echeances")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-039')")
    public List<InstallmentDto> installments(@AuthenticationPrincipal Jwt jwt, Authentication authentication,
            @PathVariable String reference) {
        return lifecycle.installments(userId(jwt), advisor(authentication), reference);
    }

    private static ResponseEntity<SignatureConfirmationDto> confirmResult(SignatureConfirmationDto result) {
        return result.confirmed() ? ResponseEntity.ok(result) : ResponseEntity.badRequest().body(result);
    }
    private static Long userId(Jwt jwt) { return Long.valueOf(jwt.getSubject()); }
    private static boolean advisor(Authentication authentication) {
        return authentication.getAuthorities().stream().anyMatch(a -> "ROLE_CONSEILLER".equals(a.getAuthority()));
    }
}
