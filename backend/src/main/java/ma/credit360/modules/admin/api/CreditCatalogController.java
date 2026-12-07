package ma.credit360.modules.admin.api;

import java.util.List;
import ma.credit360.modules.admin.api.dto.CreditProductDto;
import ma.credit360.modules.admin.api.dto.RequiredDocumentDto;
import ma.credit360.modules.admin.application.CreditCatalogService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Shared read-only reference endpoints available to authenticated credit workflow actors. */
@RestController
@RequestMapping("/api/v1/types-credits")
public class CreditCatalogController {
    private final CreditCatalogService catalog;

    public CreditCatalogController(CreditCatalogService catalog) { this.catalog = catalog; }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public List<CreditProductDto> activeProducts(@RequestParam(required = false) String q,
            @RequestParam(required = false) String family) {
        return catalog.activeProducts(q, family);
    }

    @GetMapping("/{code}")
    @PreAuthorize("isAuthenticated()")
    public CreditProductDto activeProduct(@PathVariable String code) { return catalog.activeProduct(code); }

    @GetMapping("/{code}/pieces-requises")
    @PreAuthorize("isAuthenticated()")
    public List<RequiredDocumentDto> activeRequirements(@PathVariable String code) {
        return catalog.activeRequirements(code);
    }
}
