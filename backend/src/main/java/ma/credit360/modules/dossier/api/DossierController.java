package ma.credit360.modules.dossier.api;

import java.net.URI;
import ma.credit360.modules.dossier.api.dto.ApplicationDto;
import ma.credit360.modules.dossier.api.dto.ApplicationSummaryDto;
import ma.credit360.modules.dossier.api.dto.CreateApplicationRequest;
import ma.credit360.modules.dossier.api.dto.CancelApplicationRequest;
import ma.credit360.modules.dossier.api.dto.ComplementResponseRequest;
import ma.credit360.modules.dossier.api.dto.UpdateApplicationRequest;
import ma.credit360.modules.dossier.application.DossierService;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.data.domain.Page;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/dossiers")
public class DossierController {
    private final DossierService dossiers;

    public DossierController(DossierService dossiers) { this.dossiers = dossiers; }

    @PostMapping
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('CONSEILLER') and hasAuthority('UC-011')")
    public ResponseEntity<ApplicationDto> create(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @Valid @RequestBody CreateApplicationRequest request) {
        ApplicationDto created = dossiers.create(userId(jwt), advisorScope(auth), request);
        return ResponseEntity.created(URI.create("/api/v1/dossiers/" + created.reference()))
                .eTag(quoted(created.version())).body(created);
    }

    @GetMapping
    @org.springframework.security.access.prepost.PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-012')")
    public Page<ApplicationSummaryDto> list(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @RequestParam(required = false) String q, @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return dossiers.list(userId(jwt), advisorScope(auth), q, status, page, size);
    }

    @GetMapping("/summary")
    @org.springframework.security.access.prepost.PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-012')")
    public java.util.Map<String, Long> summary(@AuthenticationPrincipal Jwt jwt, Authentication auth) {
        return dossiers.applicationStatusSummary(userId(jwt), advisorScope(auth));
    }

    @GetMapping("/{reference}")
    @org.springframework.security.access.prepost.PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-013')")
    public ResponseEntity<ApplicationDto> get(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @PathVariable String reference) {
        ApplicationDto result = dossiers.get(userId(jwt), advisorScope(auth), reference);
        return ResponseEntity.ok().eTag(quoted(result.version())).body(result);
    }

    @PatchMapping("/{reference}")
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('CONSEILLER') and hasAuthority('UC-014')")
    public ResponseEntity<ApplicationDto> update(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @PathVariable String reference, @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch,
            @Valid @RequestBody UpdateApplicationRequest request) {
        ApplicationDto result = dossiers.update(userId(jwt), advisorScope(auth), reference, ifMatch, request);
        return ResponseEntity.ok().eTag(quoted(result.version())).body(result);
    }

    @PostMapping(value = "/{reference}/pieces", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('CONSEILLER') and hasAuthority('UC-015')")
    public ResponseEntity<ApplicationDto> upload(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @PathVariable String reference, @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch,
            @RequestParam Long requirementId, @RequestPart("file") MultipartFile file) {
        ApplicationDto result = dossiers.upload(userId(jwt), advisorScope(auth), reference, ifMatch, requirementId, file);
        return ResponseEntity.ok().eTag(quoted(result.version())).body(result);
    }

    @DeleteMapping("/{reference}/pieces/{documentId}")
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('CONSEILLER') and hasAuthority('UC-016')")
    public ResponseEntity<ApplicationDto> remove(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @PathVariable String reference, @PathVariable Long documentId,
            @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch) {
        ApplicationDto result = dossiers.removeDocument(userId(jwt), advisorScope(auth), reference, ifMatch, documentId);
        return ResponseEntity.ok().eTag(quoted(result.version())).body(result);
    }

    @GetMapping("/{reference}/pieces/{documentId}/contenu")
    @org.springframework.security.access.prepost.PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-017')")
    public ResponseEntity<ByteArrayResource> download(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @PathVariable String reference, @PathVariable Long documentId) {
        DossierService.Download download = dossiers.download(userId(jwt), advisorScope(auth), reference, documentId);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(download.mediaType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(download.originalName(), java.nio.charset.StandardCharsets.UTF_8).build().toString())
                .body(new ByteArrayResource(download.content()));
    }

    @PostMapping("/{reference}/soumettre")
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('CONSEILLER') and hasAuthority('UC-018')")
    public ResponseEntity<ApplicationDto> submit(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @PathVariable String reference, @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch) {
        ApplicationDto result = dossiers.submit(userId(jwt), advisorScope(auth), reference, ifMatch);
        return ResponseEntity.ok().eTag(quoted(result.version())).body(result);
    }

    @PostMapping("/{reference}/annuler")
    @org.springframework.security.access.prepost.PreAuthorize("hasAnyRole('CONSEILLER','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-019')")
    public ResponseEntity<ApplicationDto> cancel(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @PathVariable String reference, @RequestHeader(HttpHeaders.IF_MATCH) String ifMatch,
            @Valid @RequestBody CancelApplicationRequest request) {
        ApplicationDto result = dossiers.cancel(userId(jwt), advisorScope(auth), reference, ifMatch, request.reason());
        return ResponseEntity.ok().eTag(quoted(result.version())).body(result);
    }

    @PostMapping("/{reference}/complements/{complementId}/repondre")
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('CONSEILLER') and hasAuthority('UC-026')")
    public ResponseEntity<ApplicationDto> respondComplement(@AuthenticationPrincipal Jwt jwt, Authentication auth,
            @PathVariable String reference, @PathVariable Long complementId,
            @Valid @RequestBody ComplementResponseRequest request) {
        ApplicationDto result = dossiers.respondComplement(userId(jwt), advisorScope(auth), reference, complementId, request);
        return ResponseEntity.ok().eTag(quoted(result.version())).body(result);
    }

    private static Long userId(Jwt jwt) { return Long.valueOf(jwt.getSubject()); }
    private static boolean advisorScope(Authentication auth) {
        return auth.getAuthorities().stream().anyMatch(a -> "ROLE_CONSEILLER".equals(a.getAuthority()));
    }
    private static String quoted(String version) { return version == null ? "\"\"" : "\"" + version + "\""; }
}
