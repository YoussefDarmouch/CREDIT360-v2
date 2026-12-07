package ma.credit360.modules.admin.application;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import ma.credit360.modules.admin.api.dto.CreditProductDto;
import ma.credit360.modules.admin.api.dto.RequiredDocumentChangeRequest;
import ma.credit360.modules.admin.api.dto.RequiredDocumentDto;
import ma.credit360.modules.admin.api.dto.UpdateCreditProductRequest;
import ma.credit360.modules.admin.infrastructure.persistence.entity.CreditProductEntity;
import ma.credit360.modules.admin.infrastructure.persistence.entity.RequiredDocumentEntity;
import ma.credit360.modules.admin.infrastructure.persistence.repository.CreditProductRepository;
import ma.credit360.modules.admin.infrastructure.persistence.repository.RequiredDocumentRepository;
import ma.credit360.modules.auth.application.AuditService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CreditCatalogService {
    private static final Set<String> CREDIT_FAMILIES = Set.of("IMMOBILIER", "CONSOMMATION", "AUTO", "PROFESSIONNEL");
    private final CreditProductRepository products;
    private final RequiredDocumentRepository documents;
    private final AuditService audit;

    public CreditCatalogService(CreditProductRepository products, RequiredDocumentRepository documents, AuditService audit) {
        this.products = products;
        this.documents = documents;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<CreditProductDto> products(String query, String family, Boolean active) {
        return products.search(normalize(query), normalize(family), active).stream().map(this::toProduct).toList();
    }

    @Transactional(readOnly = true)
    public List<CreditProductDto> activeProducts(String query, String family) {
        return products.search(normalize(query), normalize(family), true).stream().map(this::toProduct).toList();
    }

    @Transactional(readOnly = true)
    public CreditProductDto activeProduct(String code) {
        CreditProductEntity product = products.findById(code)
                .filter(CreditProductEntity::isActive)
                .orElseThrow(() -> notFound("ACTIVE_CREDIT_PRODUCT_NOT_FOUND", "Type de crédit actif introuvable."));
        return toProduct(product);
    }

    @Transactional(readOnly = true)
    public List<RequiredDocumentDto> activeRequirements(String productCode) {
        if (!products.findById(productCode).filter(CreditProductEntity::isActive).isPresent()) {
            throw notFound("ACTIVE_CREDIT_PRODUCT_NOT_FOUND", "Type de crédit actif introuvable.");
        }
        return documents.findByProductCodeOrderByDisplayOrderAscIdAsc(productCode).stream()
                .filter(RequiredDocumentEntity::isActive).map(this::toDocument).toList();
    }

    @Transactional(readOnly = true)
    public CreditProductDto product(String code) {
        return products.findById(code).map(this::toProduct)
                .orElseThrow(() -> notFound("CREDIT_PRODUCT_NOT_FOUND", "Type de crédit introuvable."));
    }

    @Transactional
    public CreditProductDto updateProduct(Long actorId, String code, UpdateCreditProductRequest request) {
        String familyCode = request.familyCode().trim().toUpperCase(Locale.ROOT);
        if (!CREDIT_FAMILIES.contains(familyCode)) {
            throw new AdminException(HttpStatus.BAD_REQUEST, "INVALID_CREDIT_FAMILY",
                    "La famille doit correspondre à une famille de crédit définie dans le référentiel.");
        }
        if (request.minAmount().compareTo(request.maxAmount()) > 0
                || request.minDurationMonths() > request.maxDurationMonths()) {
            throw new AdminException(HttpStatus.BAD_REQUEST, "INVALID_CREDIT_PRODUCT_RANGE",
                    "Les bornes minimales doivent être inférieures ou égales aux bornes maximales.");
        }
        CreditProductEntity product = products.lockByCode(code)
                .orElseThrow(() -> notFound("CREDIT_PRODUCT_NOT_FOUND", "Type de crédit introuvable."));
        if (product.getVersion() != request.expectedVersion()) {
            throw conflict("Le type de crédit a été modifié. Rechargez ses données avant de réessayer.");
        }
        product.update(request.label().trim(), familyCode, request.annualRate(),
                request.minAmount(), request.maxAmount(), request.minDurationMonths(),
                request.maxDurationMonths(), request.active(), OffsetDateTime.now(ZoneOffset.UTC));
        products.flush();
        audit.recordAdministrative(actorId, "ADMIN_CREDIT_PRODUCT_UPDATED", "CREDIT_PRODUCT", code,
                "{\"version\":" + product.getVersion() + "}");
        return toProduct(product);
    }

    @Transactional(readOnly = true)
    public List<RequiredDocumentDto> requiredDocuments(String productCode, Boolean active) {
        requireProduct(productCode);
        return documents.findByProductCodeOrderByDisplayOrderAscIdAsc(productCode).stream()
                .filter(document -> active == null || document.isActive() == active)
                .map(this::toDocument).toList();
    }

    /** Applies only the entries supplied: null id adds, non-null id updates. Omitted rows remain untouched. */
    @Transactional
    public List<RequiredDocumentDto> changeRequiredDocuments(Long actorId, String productCode,
            List<RequiredDocumentChangeRequest> changes) {
        requireProduct(productCode);
        Set<Long> seenIds = new HashSet<>();
        for (RequiredDocumentChangeRequest change : changes) {
            if (change.label() == null || change.label().isBlank() || change.label().length() > 200
                    || change.required() == null || change.displayOrder() == null || change.displayOrder() < 0
                    || change.active() == null) {
                throw new AdminException(HttpStatus.BAD_REQUEST, "INVALID_REQUIRED_DOCUMENT",
                        "Les informations de la pièce requise sont invalides.");
            }
            if (change.id() == null) {
                if (change.expectedVersion() != null) {
                    throw new AdminException(HttpStatus.BAD_REQUEST, "INVALID_DOCUMENT_VERSION",
                            "Une nouvelle pièce ne peut pas fournir de version attendue.");
                }
                RequiredDocumentEntity created = documents.save(new RequiredDocumentEntity(productCode,
                        change.label().trim(), change.required(), change.displayOrder(), change.active()));
                audit.recordAdministrative(actorId, "ADMIN_REQUIRED_DOCUMENT_CREATED", "REQUIRED_DOCUMENT",
                        created.getId().toString(), "{\"version\":1}");
                continue;
            }
            if (!seenIds.add(change.id())) {
                throw new AdminException(HttpStatus.BAD_REQUEST, "DUPLICATE_REQUIRED_DOCUMENT",
                        "Une même pièce ne peut être modifiée deux fois dans la requête.");
            }
            if (change.expectedVersion() == null || change.expectedVersion() < 1) {
                throw new AdminException(HttpStatus.BAD_REQUEST, "EXPECTED_VERSION_REQUIRED",
                        "La version attendue est obligatoire pour modifier une pièce existante.");
            }
            RequiredDocumentEntity document = documents.lockForProduct(change.id(), productCode)
                    .orElseThrow(() -> notFound("REQUIRED_DOCUMENT_NOT_FOUND", "Pièce requise introuvable pour ce type de crédit."));
            if (document.getVersion() != change.expectedVersion()) {
                throw conflict("La pièce requise a été modifiée. Rechargez la liste avant de réessayer.");
            }
            document.update(change.label().trim(), change.required(), change.displayOrder(), change.active());
            documents.flush();
            audit.recordAdministrative(actorId, "ADMIN_REQUIRED_DOCUMENT_UPDATED", "REQUIRED_DOCUMENT",
                    document.getId().toString(), "{\"version\":" + document.getVersion() + "}");
        }
        return requiredDocuments(productCode, null);
    }

    private void requireProduct(String code) {
        if (!products.existsById(code)) throw notFound("CREDIT_PRODUCT_NOT_FOUND", "Type de crédit introuvable.");
    }

    private CreditProductDto toProduct(CreditProductEntity entity) {
        // annual_rate is a nominal annual percentage; simulation converts it to a monthly decimal using / 1200.
        return new CreditProductDto(entity.getProductCode(), entity.getLabel(), entity.getFamilyCode(),
                entity.getAnnualRate(), entity.getMinAmount(), entity.getMaxAmount(),
                entity.getMinDurationMonths(), entity.getMaxDurationMonths(), entity.isActive(),
                entity.getVersion(), entity.getChangedAt());
    }

    private RequiredDocumentDto toDocument(RequiredDocumentEntity entity) {
        return new RequiredDocumentDto(entity.getId(), entity.getProductCode(), entity.getLabel(),
                entity.isRequired(), entity.getDisplayOrder(), entity.isActive(), entity.getVersion());
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private AdminException notFound(String code, String message) {
        return new AdminException(HttpStatus.NOT_FOUND, code, message);
    }

    private AdminException conflict(String message) {
        return new AdminException(HttpStatus.CONFLICT, "CATALOG_VERSION_CONFLICT", message);
    }
}
