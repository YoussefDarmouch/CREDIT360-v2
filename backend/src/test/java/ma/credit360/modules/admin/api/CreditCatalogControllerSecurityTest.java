package ma.credit360.modules.admin.api;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;

import ma.credit360.modules.admin.application.CreditCatalogService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

@SpringJUnitConfig(CreditCatalogControllerSecurityTest.TestConfiguration.class)
class CreditCatalogControllerSecurityTest {
    @Autowired CreditCatalogController controller;
    @Autowired CreditCatalogService catalog;

    @BeforeEach
    void clearServiceInteractions() { reset(catalog); }

    @Test @WithMockUser(authorities = "ROLE_CONSEILLER")
    void counselorMayReadActiveProductsAndRequirements() { permitsRead(); }

    @Test @WithMockUser(authorities = "ROLE_ANALYSTE")
    void analystMayReadActiveProductsAndRequirements() { permitsRead(); }

    @Test @WithMockUser(authorities = "ROLE_RESPONSABLE")
    void managerMayReadActiveProductsAndRequirements() { permitsRead(); }

    @Test @WithMockUser(authorities = "ROLE_ADMINISTRATEUR")
    void administratorMayReadActiveProductsAndRequirements() { permitsRead(); }

    @Test
    void anonymousCannotReadTheSharedCatalog() {
        assertThatThrownBy(() -> controller.activeProducts(null, null))
                .isInstanceOf(AuthenticationCredentialsNotFoundException.class);
    }

    private void permitsRead() {
        controller.activeProducts(null, null);
        controller.activeRequirements("AUTO");
        verify(catalog).activeProducts(null, null);
        verify(catalog).activeRequirements("AUTO");
    }

    @Configuration
    @EnableMethodSecurity
    static class TestConfiguration {
        @Bean CreditCatalogService creditCatalogService() { return mock(CreditCatalogService.class); }
        @Bean CreditCatalogController creditCatalogController(CreditCatalogService service) {
            return new CreditCatalogController(service);
        }
    }
}
