package ma.credit360.modules.credit.api;

import java.net.URI;
import java.util.List;
import ma.credit360.modules.credit.api.dto.*;
import ma.credit360.modules.credit.application.PostDisbursementService;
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
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import jakarta.validation.Valid;

@Validated
@RestController
@RequestMapping("/api/v1")
public class PostDisbursementController {
    private final PostDisbursementService service;
    public PostDisbursementController(PostDisbursementService service) { this.service=service; }

    @PostMapping("/credits/{reference}/remboursements")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-040')")
    public RepaymentDto repay(@AuthenticationPrincipal Jwt jwt, Authentication auth,@PathVariable String reference,@Valid @RequestBody RecordRepaymentRequest body) { return service.recordRepayment(id(jwt),advisor(auth),reference,body); }
    @PostMapping("/credits/{reference}/cloturer")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-041')")
    public CloseCreditDto close(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable String reference) { return service.closeCredit(id(jwt),advisor(auth),reference); }
    @GetMapping("/recharges/credits")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-045')")
    public List<TopUpCreditOptionDto> topUpCredits(@AuthenticationPrincipal Jwt jwt,Authentication auth) { return service.topUpCreditOptions(id(jwt),advisor(auth)); }
    @GetMapping("/recharges/{creditReference}/echeances")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-045')")
    public List<TopUpInstallmentDto> topUpInstallments(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable String creditReference) { return service.topUpInstallments(id(jwt),advisor(auth),creditReference); }
    @GetMapping("/recharges/{creditReference}/dossiers-eligibles")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-045')")
    public List<TopUpApplicationOptionDto> eligibleTopUpApplications(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable String creditReference) { return service.eligibleTopUpApplications(id(jwt),advisor(auth),creditReference); }
    @PostMapping("/recharges/simuler")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-045')")
    public TopUpSimulationDto simulateTopUp(@AuthenticationPrincipal Jwt jwt,Authentication auth,@Valid @RequestBody TopUpSimulationRequest body) { return service.simulateTopUp(id(jwt),advisor(auth),body.creditReference(),body); }
    @GetMapping("/recharges")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-046')")
    public List<TopUpDto> topUps(@AuthenticationPrincipal Jwt jwt,Authentication auth) { return service.topUps(id(jwt),advisor(auth)); }
    @PostMapping("/recharges")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-046')")
    public ResponseEntity<TopUpDto> requestTopUp(@AuthenticationPrincipal Jwt jwt,Authentication auth,@Valid @RequestBody CreateTopUpRequest body) { var value=service.requestTopUp(id(jwt),advisor(auth),body); return ResponseEntity.created(URI.create("/api/v1/recharges/"+value.reference())).body(value); }
    @PostMapping("/recharges/{reference}/valider")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-047')")
    public TopUpDto approveTopUp(@AuthenticationPrincipal Jwt jwt,@PathVariable String reference,@Valid @RequestBody ReleaseDecisionRequest body) { return service.decideTopUp(id(jwt),reference,true,body.reason()); }
    @PostMapping("/recharges/{reference}/refuser")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-048')")
    public TopUpDto refuseTopUp(@AuthenticationPrincipal Jwt jwt,@PathVariable String reference,@Valid @RequestBody ReleaseDecisionRequest body) { return service.decideTopUp(id(jwt),reference,false,body.reason()); }
    @PostMapping("/recharges/{reference}/executer")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-049')")
    public CreditDto executeTopUp(@AuthenticationPrincipal Jwt jwt,@PathVariable String reference) { return service.executeTopUp(id(jwt),reference); }
    @GetMapping("/impayes")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-043')")
    public List<DelinquencyDto> delinquencies(@AuthenticationPrincipal Jwt jwt,Authentication auth,@RequestParam(defaultValue="false") boolean includeClosed) { return service.delinquencies(id(jwt),advisor(auth),includeClosed); }
    @PostMapping("/impayes/{alertId}/actions")
    @PreAuthorize("hasAnyRole('CONSEILLER','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-044')")
    public CollectionActionDto collectionAction(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable long alertId,@Valid @RequestBody CreateCollectionActionRequest body) { return service.addCollectionAction(id(jwt),advisor(auth),alertId,body); }
    @GetMapping("/impayes/actions/{actionId}/document")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-043')")
    public ResponseEntity<ByteArrayResource> notice(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable long actionId) { var f=service.collectionNotice(id(jwt),advisor(auth),actionId); return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).header(HttpHeaders.CONTENT_DISPOSITION,ContentDisposition.attachment().filename(f.name()).build().toString()).body(new ByteArrayResource(f.bytes())); }
    @GetMapping("/credits/{reference}/garanties")
    @PreAuthorize("hasAnyRole('CONSEILLER','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-050')")
    public List<CollateralDto> collaterals(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable String reference) { return service.activeCollaterals(id(jwt),advisor(auth),reference); }
    @GetMapping("/mainlevees")
    @PreAuthorize("hasAnyRole('CONSEILLER','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-050')")
    public List<ReleaseDto> releases(@AuthenticationPrincipal Jwt jwt,Authentication auth) { return service.releases(id(jwt),advisor(auth)); }
    @GetMapping("/mainlevees/credits")
    @PreAuthorize("hasAnyRole('CONSEILLER','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-050')")
    public List<ReleaseCreditOptionDto> releaseCreditOptions(@AuthenticationPrincipal Jwt jwt,Authentication auth) { return service.releaseCreditOptions(id(jwt),advisor(auth)); }
    @PostMapping("/mainlevees")
    @PreAuthorize("hasAnyRole('CONSEILLER','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-050')")
    public ResponseEntity<ReleaseDto> requestRelease(@AuthenticationPrincipal Jwt jwt,Authentication auth,@Valid @RequestBody CreateReleaseRequest body) { var v=service.requestRelease(id(jwt),advisor(auth),body); return ResponseEntity.created(URI.create("/api/v1/mainlevees/"+v.reference())).body(v); }
    @PostMapping("/mainlevees/{reference}/valider")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-051')")
    public ReleaseDto approveRelease(@AuthenticationPrincipal Jwt jwt,@PathVariable String reference,@Valid @RequestBody ReleaseDecisionRequest body) { return service.decideRelease(id(jwt),reference,true,body); }
    @PostMapping("/mainlevees/{reference}/refuser")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-052')")
    public ReleaseDto refuseRelease(@AuthenticationPrincipal Jwt jwt,@PathVariable String reference,@Valid @RequestBody ReleaseDecisionRequest body) { return service.decideRelease(id(jwt),reference,false,body); }
    @PostMapping("/mainlevees/{reference}/delivrer")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-053')")
    public ReleaseDto deliverRelease(@AuthenticationPrincipal Jwt jwt,@PathVariable String reference) { return service.deliverRelease(id(jwt),reference); }
    @PutMapping(value="/mainlevees/{reference}/radiation",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-078')")
    public ReleaseDto confirmRadiation(@AuthenticationPrincipal Jwt jwt,@PathVariable String reference,@RequestParam String radiationReference,@RequestParam java.time.LocalDate radiationDate,@RequestPart("file") MultipartFile file) { return service.recordExternalRadiation(id(jwt),reference,radiationReference,radiationDate,file); }
    @GetMapping("/mainlevees/{reference}/certificat")
    @PreAuthorize("hasAnyRole('CONSEILLER','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-072')")
    public ResponseEntity<ByteArrayResource> certificate(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable String reference) { var f=service.releaseCertificate(id(jwt),reference,advisor(auth)); return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).header(HttpHeaders.CONTENT_DISPOSITION,ContentDisposition.attachment().filename(f.name()).build().toString()).body(new ByteArrayResource(f.bytes())); }
    @GetMapping("/assurances")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-071')")
    public List<InsuranceDto> insurances(@AuthenticationPrincipal Jwt jwt,Authentication auth) { return service.insurances(id(jwt),advisor(auth)); }
    @GetMapping("/assurances/credits")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-071')")
    public List<InsuranceCreditOptionDto> insuranceCredits(@AuthenticationPrincipal Jwt jwt,Authentication auth) { return service.insuranceCreditOptions(id(jwt),advisor(auth)); }
    @GetMapping("/assurances/types")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-071')")
    public List<InsuranceTypeOptionDto> insuranceTypes(@AuthenticationPrincipal Jwt jwt) { return service.activeInsuranceTypes(id(jwt)); }
    @PostMapping("/assurances")
    @PreAuthorize("hasAnyRole('CONSEILLER','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-054')")
    public ResponseEntity<InsuranceDto> proposeInsurance(@AuthenticationPrincipal Jwt jwt,Authentication auth,@Valid @RequestBody InsuranceProposalRequest body) { var v=service.proposeInsurance(id(jwt),advisor(auth),body); return ResponseEntity.created(URI.create("/api/v1/assurances/"+v.reference())).body(v); }
    @PostMapping("/assurances/{reference}/souscrire")
    @PreAuthorize("hasAnyRole('CONSEILLER','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-055')")
    public InsuranceDto subscribe(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable String reference,@Valid @RequestBody InsuranceSubscribeRequest body) { return service.subscribeInsurance(id(jwt),advisor(auth),reference,body); }
    @GetMapping("/assurances/{reference}/documents")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-071')")
    public List<ConsentDocumentOptionDto> consentDocuments(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable String reference) { return service.insuranceConsentDocuments(id(jwt),advisor(auth),reference); }
    @PostMapping(value="/assurances/{reference}/consentement",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('CONSEILLER','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-055')")
    public ConsentDocumentOptionDto uploadInsuranceConsent(@AuthenticationPrincipal Jwt jwt,Authentication auth,@PathVariable String reference,@RequestPart("file") MultipartFile file) { return service.uploadInsuranceConsent(id(jwt),advisor(auth),reference,file); }
    @PostMapping("/assurances/{reference}/activer")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-056')")
    public InsuranceDto activate(@AuthenticationPrincipal Jwt jwt,@PathVariable String reference) { return service.activateInsurance(id(jwt),reference); }
    @PostMapping("/assurances/{reference}/resilier")
    @PreAuthorize("hasAnyRole('RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-057')")
    public InsuranceDto cancel(@AuthenticationPrincipal Jwt jwt,@PathVariable String reference,@Valid @RequestBody InsuranceCancelRequest body) { return service.cancelInsurance(id(jwt),reference,body); }
    @GetMapping("/admin/insurance-rates")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-070')")
    public List<InsuranceRateDto> insuranceRates(@AuthenticationPrincipal Jwt jwt) { return service.insuranceRates(id(jwt)); }
    @PutMapping("/admin/insurance-rates/{type}")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-070')")
    public InsuranceRateDto configureRate(@AuthenticationPrincipal Jwt jwt,@PathVariable String type,@RequestHeader(value=HttpHeaders.IF_MATCH,required=false) String ifMatch,@Valid @RequestBody UpdateInsuranceRateRequest body) { return service.configureInsuranceRate(id(jwt),type,ifMatch,body); }
    @DeleteMapping("/admin/insurance-rates/{type}")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-070')")
    public DeleteInsuranceRateResultDto deleteRate(@AuthenticationPrincipal Jwt jwt,@PathVariable String type,@RequestHeader(value=HttpHeaders.IF_MATCH,required=false) String ifMatch) { return service.deleteInsuranceRate(id(jwt),type,ifMatch); }

    private static long id(Jwt jwt) { return Long.parseLong(jwt.getSubject()); }
    private static boolean advisor(Authentication auth) { return auth.getAuthorities().stream().anyMatch(a->"ROLE_CONSEILLER".equals(a.getAuthority())); }
}
