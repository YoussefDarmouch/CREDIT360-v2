package ma.credit360.modules.admin.api;

import java.util.List;
import ma.credit360.modules.admin.api.dto.CreditProductDto;
import ma.credit360.modules.admin.api.dto.RequiredDocumentChangeRequest;
import ma.credit360.modules.admin.api.dto.RequiredDocumentDto;
import ma.credit360.modules.admin.api.dto.UpdateCreditProductRequest;
import ma.credit360.modules.admin.application.CreditCatalogService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/admin/types-credits")
public class CreditCatalogAdminController {
    private final CreditCatalogService catalog;

    public CreditCatalogAdminController(CreditCatalogService catalog) { this.catalog = catalog; }

    @GetMapping
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-065')")
    public List<CreditProductDto> products(@RequestParam(required = false) String q,
            @RequestParam(required = false) String family, @RequestParam(required = false) Boolean active) {
        return catalog.products(q, family, active);
    }

    @GetMapping("/{code}")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-065')")
    public CreditProductDto product(@PathVariable String code) { return catalog.product(code); }

    @PutMapping("/{code}")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-065')")
    public CreditProductDto updateProduct(@AuthenticationPrincipal Jwt jwt, @PathVariable String code,
            @Valid @RequestBody UpdateCreditProductRequest request) {
        return catalog.updateProduct(Long.valueOf(jwt.getSubject()), code, request);
    }

    @GetMapping("/{code}/pieces-requises")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-066')")
    public List<RequiredDocumentDto> requiredDocuments(@PathVariable String code,
            @RequestParam(required = false) Boolean active) {
        return catalog.requiredDocuments(code, active);
    }

    @PutMapping("/{code}/pieces-requises")
    @PreAuthorize("hasRole('ADMINISTRATEUR') and hasAuthority('UC-066')")
    public List<RequiredDocumentDto> changeRequiredDocuments(@AuthenticationPrincipal Jwt jwt,
            @PathVariable String code, @Valid @RequestBody List<@Valid RequiredDocumentChangeRequest> changes) {
        return catalog.changeRequiredDocuments(Long.valueOf(jwt.getSubject()), code, changes);
    }
}
