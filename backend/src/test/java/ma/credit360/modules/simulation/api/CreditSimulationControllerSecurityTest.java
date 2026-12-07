package ma.credit360.modules.simulation.api;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verifyNoInteractions;

import ma.credit360.modules.simulation.application.CreditSimulationService;
import ma.credit360.modules.simulation.api.dto.CreateSimulationRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

@SpringJUnitConfig(CreditSimulationControllerSecurityTest.TestConfiguration.class)
class CreditSimulationControllerSecurityTest {
    @Autowired CreditSimulationController controller;
    @Autowired CreditSimulationService service;

    @BeforeEach void resetService() { reset(service); }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-010"})
    void uc010IsAvailableToEveryValidatedRoleAndDoesNotRestrictSimulationToCounselor() {
        controller.history(jwt(23), 0, 20);
        org.mockito.Mockito.verify(service).history(23L, 0, 20);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER"})
    void effectiveUc010PermissionIsRequired() {
        assertThatThrownBy(() -> controller.history(jwt(19), 0, 20)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-010"})
    void associationRequiresTheExistingClientReadPermission() {
        assertThatThrownBy(() -> controller.create(jwt(19), auth("ROLE_CONSEILLER", "UC-010"),
                requestWithClient())).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-010", "UC-008"})
    void counselorScopeIsPassedToTheClientAccessCheck() {
        controller.create(jwt(19), auth("ROLE_CONSEILLER", "UC-010", "UC-008"), requestWithClient());
        org.mockito.Mockito.verify(service).create(19L, true, 42L, requestWithClient());
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-010"})
    void analystCanReadButCannotCreateSimulationEvenWithUc010() {
        assertThatThrownBy(() -> controller.create(jwt(23), auth("ROLE_ANALYSTE", "UC-010"), requestWithClient()))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_RESPONSABLE", "UC-010"})
    void responsibleCanReadButCannotCreateSimulationEvenWithUc010() {
        assertThatThrownBy(() -> controller.create(jwt(23), auth("ROLE_RESPONSABLE", "UC-010"), requestWithClient()))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ADMINISTRATEUR", "UC-010"})
    void administratorCanCreateSimulationWhenPermissionIsPresent() {
        controller.create(jwt(23), auth("ROLE_ADMINISTRATEUR", "UC-010"), requestWithoutClient());
        org.mockito.Mockito.verify(service).create(23L, false, null, requestWithoutClient());
    }

    private Jwt jwt(long subject) {
        return Jwt.withTokenValue("test-token").header("alg", "none").claim("sub", Long.toString(subject)).build();
    }

    private Authentication auth(String... authorities) {
        return new UsernamePasswordAuthenticationToken("19", "", java.util.Arrays.stream(authorities)
                .map(SimpleGrantedAuthority::new).toList());
    }

    private CreateSimulationRequest requestWithClient() {
        return new CreateSimulationRequest("DEMO_AUTO", 42L, new java.math.BigDecimal("10000.00"), 12,
                new java.math.BigDecimal("10000.00"), java.math.BigDecimal.ZERO);
    }
    private CreateSimulationRequest requestWithoutClient() {
        return new CreateSimulationRequest("DEMO_AUTO", null, new java.math.BigDecimal("10000.00"), 12,
                new java.math.BigDecimal("10000.00"), java.math.BigDecimal.ZERO);
    }

    @Configuration @EnableMethodSecurity
    static class TestConfiguration {
        @Bean CreditSimulationService creditSimulationService() { return mock(CreditSimulationService.class); }
        @Bean CreditSimulationController creditSimulationController(CreditSimulationService service) {
            return new CreditSimulationController(service);
        }
    }
}
