package ma.credit360.modules.credit.api;

import java.net.URI;
import java.util.List;
import java.util.UUID;
import ma.credit360.modules.credit.api.dto.*;
import ma.credit360.modules.credit.application.GuaranteeService;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import jakarta.validation.Valid;

@Validated
@RestController
@RequestMapping("/api/v1/dossiers/{reference}/garanties")
public class GuaranteeController {
    private final GuaranteeService service;
    public GuaranteeController(GuaranteeService service) { this.service=service; }

    @GetMapping
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-077')")
    public List<GuaranteeDto> list(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable String reference) {
        return service.list(id(jwt),advisor(auth),reference);
    }
    @PostMapping
    @PreAuthorize("hasRole('CONSEILLER') and hasAuthority('UC-073')")
    public ResponseEntity<GuaranteeDto> propose(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable String reference,@Valid @RequestBody GuaranteeCreateRequest body) {
        var result=service.propose(id(jwt),role(auth),advisor(auth),reference,body);
        return ResponseEntity.created(URI.create("/api/v1/dossiers/"+reference+"/garanties/"+result.id())).eTag(quote(result.version())).body(result);
    }
    @PatchMapping("/{guaranteeId}")
    @PreAuthorize("hasRole('CONSEILLER') and hasAuthority('UC-073')")
    public ResponseEntity<GuaranteeDto> update(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable String reference,@PathVariable long guaranteeId,@RequestHeader(HttpHeaders.IF_MATCH) String ifMatch,@Valid @RequestBody GuaranteeUpdateRequest body) {
        var result=service.update(id(jwt),role(auth),advisor(auth),reference,guaranteeId,ifMatch,body);
        return ResponseEntity.ok().eTag(quote(result.version())).body(result);
    }
    @PostMapping(value="/{guaranteeId}/justificatifs",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR')")
    public ma.credit360.modules.credit.api.dto.GuaranteeDocumentDto upload(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable long guaranteeId,@RequestParam String type,@RequestPart("file") MultipartFile file) {
        return service.uploadDocument(id(jwt),role(auth),guaranteeId,type,file);
    }
    @PostMapping("/{guaranteeId}/evaluations")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-074')")
    public GuaranteeDto assess(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable long guaranteeId,@Valid @RequestBody GuaranteeAssessmentRequest body) {
        return service.assess(id(jwt),role(auth),guaranteeId,body,null);
    }
    @PostMapping("/{guaranteeId}/exiger")
    @PreAuthorize("hasAnyRole('ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-075')")
    public GuaranteeDto require(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable long guaranteeId,@Valid @RequestBody GuaranteeRequirementRequest body) {
        return service.require(id(jwt),role(auth),guaranteeId,body);
    }
    @PostMapping("/{guaranteeId}/constitution")
    @PreAuthorize("hasRole('RESPONSABLE') and hasAuthority('UC-076')")
    public GuaranteeDto confirm(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable long guaranteeId,@Valid @RequestBody GuaranteeConstitutionRequest body) {
        return service.confirmConstitution(id(jwt),role(auth),guaranteeId,body);
    }
    @GetMapping("/justificatifs/{fileId}")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-077')")
    public ResponseEntity<ByteArrayResource> download(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable String reference,@PathVariable UUID fileId) {
        byte[] bytes=service.downloadDocument(id(jwt),role(auth),advisor(auth),reference,fileId);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_OCTET_STREAM).header(HttpHeaders.CONTENT_DISPOSITION,ContentDisposition.attachment().filename(fileId.toString()).build().toString()).body(new ByteArrayResource(bytes));
    }
    private static long id(Jwt jwt){return Long.parseLong(jwt.getSubject());}
    private static boolean advisor(Authentication auth){return auth.getAuthorities().stream().anyMatch(a->"ROLE_CONSEILLER".equals(a.getAuthority()));}
    private static String role(Authentication auth){return auth.getAuthorities().stream().map(a->a.getAuthority()).filter(a->a.startsWith("ROLE_")).map(a->a.substring(5)).findFirst().orElse("");}
    private static String quote(String value){return "\""+value+"\"";}
}
