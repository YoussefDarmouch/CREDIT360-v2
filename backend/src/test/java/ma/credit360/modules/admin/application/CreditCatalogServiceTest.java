package ma.credit360.modules.admin.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import ma.credit360.modules.admin.api.dto.RequiredDocumentChangeRequest;
import ma.credit360.modules.admin.api.dto.UpdateCreditProductRequest;
import ma.credit360.modules.admin.infrastructure.persistence.entity.CreditProductEntity;
import ma.credit360.modules.admin.infrastructure.persistence.entity.RequiredDocumentEntity;
import ma.credit360.modules.admin.infrastructure.persistence.repository.CreditProductRepository;
import ma.credit360.modules.admin.infrastructure.persistence.repository.RequiredDocumentRepository;
import ma.credit360.modules.auth.application.AuditService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class CreditCatalogServiceTest {
    private CreditProductRepository products;
    private RequiredDocumentRepository documents;
    private AuditService audit;
    private CreditCatalogService service;

    @BeforeEach
    void setUp() {
        products = mock(CreditProductRepository.class);
        documents = mock(RequiredDocumentRepository.class);
        audit = mock(AuditService.class);
        service = new CreditCatalogService(products, documents, audit);
    }

    @Test
    void rejectsInvalidProductRangesWithoutMutation() {
        var request = productRequest("100.00", "50.00", 12, 24, 1);
        assertThatThrownBy(() -> service.updateProduct(7L, "AUTO", request))
                .isInstanceOf(AdminException.class)
                .hasMessageContaining("bornes minimales");
        verify(products, never()).lockByCode(any());
        verify(audit, never()).recordAdministrative(any(), any(), any(), any(), any());
    }

    @Test
    void rejectsUndocumentedCreditFamilyWithoutMutation() {
        var request = new UpdateCreditProductRequest("Produit", "FAMILLE_INCONNUE", new BigDecimal("1.000000"),
                new BigDecimal("1.00"), new BigDecimal("10.00"), 1, 12, true, 1);
        assertThatThrownBy(() -> service.updateProduct(7L, "AUTO", request))
                .isInstanceOf(AdminException.class)
                .hasMessageContaining("famille de crédit");
        verify(products, never()).lockByCode(any());
        verify(audit, never()).recordAdministrative(any(), any(), any(), any(), any());
    }

    @Test
    void refusesStaleProductVersionWithoutChangingIt() {
        CreditProductEntity current = mock(CreditProductEntity.class);
        when(current.getVersion()).thenReturn(4);
        when(products.lockByCode("AUTO")).thenReturn(Optional.of(current));

        assertThatThrownBy(() -> service.updateProduct(7L, "AUTO", productRequest("1", "100", 12, 24, 3)))
                .isInstanceOf(AdminException.class)
                .hasMessageContaining("modifié");

        verify(current, never()).update(any(), any(), any(), any(), any(), anyInt(), anyInt(), anyBoolean(), any());
        verify(products, never()).flush();
        verify(audit, never()).recordAdministrative(any(), any(), any(), any(), any());
    }

    @Test
    void updatesProductWithCurrentVersionAndAuditsTheVersionedChange() {
        CreditProductEntity current = mock(CreditProductEntity.class);
        when(current.getVersion()).thenReturn(2);
        when(current.getProductCode()).thenReturn("AUTO");
        when(current.getLabel()).thenReturn("Automobile");
        when(current.getFamilyCode()).thenReturn("AUTO");
        when(current.getAnnualRate()).thenReturn(new BigDecimal("4.250000"));
        when(current.getMinAmount()).thenReturn(new BigDecimal("10000.00"));
        when(current.getMaxAmount()).thenReturn(new BigDecimal("500000.00"));
        when(current.getMinDurationMonths()).thenReturn(12);
        when(current.getMaxDurationMonths()).thenReturn(72);
        when(current.isActive()).thenReturn(true);
        when(current.getChangedAt()).thenReturn(OffsetDateTime.now());
        when(products.lockByCode("AUTO")).thenReturn(Optional.of(current));

        var result = service.updateProduct(7L, "AUTO", productRequest("10000", "500000", 12, 72, 2));

        assertThat(result.code()).isEqualTo("AUTO");
        verify(current).update(eq("Automobile"), eq("AUTO"), any(), any(), any(), eq(12), eq(72), eq(true), any());
        verify(products).flush();
        verify(audit).recordAdministrative(7L, "ADMIN_CREDIT_PRODUCT_UPDATED", "CREDIT_PRODUCT", "AUTO", "{\"version\":2}");
    }

    @Test
    void addsRequiredDocumentWithoutReplacingOtherChecklistRows() {
        when(products.existsById("AUTO")).thenReturn(true);
        RequiredDocumentEntity created = mock(RequiredDocumentEntity.class);
        when(created.getId()).thenReturn(19L);
        when(documents.save(any(RequiredDocumentEntity.class))).thenReturn(created);
        when(documents.findByProductCodeOrderByDisplayOrderAscIdAsc("AUTO")).thenReturn(List.of());

        var result = service.changeRequiredDocuments(7L, "AUTO",
                List.of(new RequiredDocumentChangeRequest(null, "Justificatif de revenus", true, 1, true, null)));

        assertThat(result).isEmpty();
        verify(documents).save(any(RequiredDocumentEntity.class));
        verify(documents, never()).delete(any(RequiredDocumentEntity.class));
        verify(audit).recordAdministrative(eq(7L), eq("ADMIN_REQUIRED_DOCUMENT_CREATED"),
                eq("REQUIRED_DOCUMENT"), eq("19"), eq("{\"version\":1}"));
    }

    @Test
    void rejectsInvalidDocumentOrderAndVersionWithoutWriting() {
        when(products.existsById("AUTO")).thenReturn(true);
        var invalidOrder = new RequiredDocumentChangeRequest(null, "Pièce", true, -1, true, null);

        assertThatThrownBy(() -> service.changeRequiredDocuments(7L, "AUTO", List.of(invalidOrder)))
                .isInstanceOf(AdminException.class)
                .hasMessageContaining("informations");
        verify(documents, never()).save(any(RequiredDocumentEntity.class));
    }

    private UpdateCreditProductRequest productRequest(String min, String max, int minDuration,
            int maxDuration, int expectedVersion) {
        return new UpdateCreditProductRequest("Automobile", "AUTO", new BigDecimal("4.250000"),
                new BigDecimal(min), new BigDecimal(max), minDuration, maxDuration, true, expectedVersion);
    }
}
