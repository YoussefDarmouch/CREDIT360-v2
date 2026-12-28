package ma.credit360.modules.report.api;

import ma.credit360.modules.report.application.ReportExportService;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exports scoped dossier and credit reports (UC-061).
 */
@RestController
@RequestMapping("/api/v1/rapports")
public class ReportController {
    private final ReportExportService reports;

    public ReportController(ReportExportService reports) {
        this.reports = reports;
    }

    @GetMapping("/export")
    @PreAuthorize("hasAnyRole('CONSEILLER','ANALYSTE','RESPONSABLE','ADMINISTRATEUR') and hasAuthority('UC-061')")
    public ResponseEntity<ByteArrayResource> export(
            @AuthenticationPrincipal Jwt jwt,
            Authentication authentication,
            @RequestParam(defaultValue = "dossiers") String type,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "csv") String format) {
        boolean advisorScope = authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_CONSEILLER".equals(a.getAuthority()));
        var report = reports.export(Long.valueOf(jwt.getSubject()), advisorScope, type, status, q, format);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(report.mediaType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(report.filename(), java.nio.charset.StandardCharsets.UTF_8).build().toString())
                .body(new ByteArrayResource(report.content()));
    }
}

