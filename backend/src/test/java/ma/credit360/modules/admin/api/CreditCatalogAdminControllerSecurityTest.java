package ma.credit360.modules.admin.api;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import ma.credit360.modules.admin.application.CreditCatalogService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

@SpringJUnitConfig(CreditCatalogAdminControllerSecurityTest.TestConfiguration.class)
class CreditCatalogAdminControllerSecurityTest {
    @Autowired CreditCatalogAdminController controller;
    @Autowired CreditCatalogService catalog;

    @BeforeEach
    void clearServiceInteractions() { reset(catalog); }

    @Test
    @WithMockUser(authorities = {"ROLE_ADMINISTRATEUR", "UC-065"})
    void administratorWithCatalogPermissionMayReadProducts() {
        controller.products(null, null, true);
        verify(catalog).products(null, null, true);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ADMINISTRATEUR"})
    void administratorWithoutCatalogPermissionCannotReadOrChangeProducts() {
        assertThatThrownBy(() -> controller.products(null, null, null)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(catalog);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-065"})
    void nonAdministratorCannotManageTheCatalogEvenIfThePermissionIsPresent() {
        assertThatThrownBy(() -> controller.requiredDocuments("AUTO", null)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(catalog);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ADMINISTRATEUR", "UC-066"})
    void administratorWithDocumentPermissionMayReadRequirements() {
        controller.requiredDocuments("AUTO", null);
        verify(catalog).requiredDocuments("AUTO", null);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ADMINISTRATEUR"})
    void administratorWithoutDocumentPermissionCannotReadRequirements() {
        assertThatThrownBy(() -> controller.requiredDocuments("AUTO", null)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(catalog);
    }

    @Configuration
    @EnableMethodSecurity
    static class TestConfiguration {
        @Bean CreditCatalogService creditCatalogService() { return mock(CreditCatalogService.class); }
        @Bean CreditCatalogAdminController creditCatalogAdminController(CreditCatalogService service) {
            return new CreditCatalogAdminController(service);
        }
    }
}
