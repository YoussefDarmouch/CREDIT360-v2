package ma.credit360.modules.client.api;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import ma.credit360.modules.client.application.ClientService;
import java.time.LocalDate;
import ma.credit360.modules.client.api.dto.ClientDto;
import ma.credit360.modules.client.api.dto.CreateClientRequest;
import ma.credit360.modules.client.api.dto.UpdateClientRequest;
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

@SpringJUnitConfig(ClientControllerSecurityTest.TestConfiguration.class)
class ClientControllerSecurityTest {
    @Autowired ClientController controller;
    @Autowired ClientService service;

    @BeforeEach
    void resetInteractions() { reset(service); }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-007"})
    void counselorWithCreatePermissionMayCreateUsingAuthenticatedSubject() {
        when(service.create(19L, request())).thenReturn(new ClientDto(41L, "CIN-123", "Samira", "El Amrani",
                LocalDate.of(1988, 1, 1), "MARIE", 1, "0600000000", null, "Casablanca", "Casablanca", "Maroc",
                "COMMERCANT", "Artisane", null, null, "AQIDBAUGBwg"));
        controller.create(jwt(19), request());
        verify(service).create(19L, request());
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-007"})
    void analystCannotCreateEvenIfPermissionWasAccidentallyGranted() {
        assertThatThrownBy(() -> controller.create(jwt(19), request())).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_RESPONSABLE", "UC-007"})
    void responsibleCannotCreateCommercialClientEvenIfPermissionWasAccidentallyGranted() {
        assertThatThrownBy(() -> controller.create(jwt(19), request())).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ADMINISTRATEUR", "UC-007"})
    void administratorMayCreateClientWhenEffectivePermissionIsPresent() {
        when(service.create(19L, request())).thenReturn(new ClientDto(41L, "CIN-123", "Samira", "El Amrani",
                LocalDate.of(1988, 1, 1), "MARIE", 1, "0600000000", null, "Casablanca", "Casablanca", "Maroc",
                "COMMERCANT", "Artisane", null, null, "AQIDBAUGBwg"));
        controller.create(jwt(19), request());
        verify(service).create(19L, request());
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER"})
    void effectivePermissionIsRequiredForSearch() {
        Authentication authentication = auth("ROLE_CONSEILLER");
        assertThatThrownBy(() -> controller.search(jwt(19), authentication, null, 0, 20))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-009"})
    void counselorWithUpdatePermissionMayUpdateWithinAdvisorScope() {
        controller.update(jwt(19), auth("ROLE_CONSEILLER"), 42L, "AQIDBAUGBwg",
                updateRequest());
        verify(service).update(19L, true, 42L, "AQIDBAUGBwg",
                updateRequest());
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-009"})
    void analystCannotUpdateClientEvenIfPermissionWasAccidentallyGranted() {
        assertThatThrownBy(() -> controller.update(jwt(19), auth("ROLE_ANALYSTE"), 42L, "version",
                updateRequest()))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_RESPONSABLE", "UC-009"})
    void responsibleCannotUpdateCommercialClientEvenIfPermissionWasAccidentallyGranted() {
        assertThatThrownBy(() -> controller.update(jwt(19), auth("ROLE_RESPONSABLE"), 42L, "version", updateRequest()))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    private Jwt jwt(long subject) {
        return Jwt.withTokenValue("test-token").header("alg", "none").claim("sub", Long.toString(subject)).build();
    }

    private Authentication auth(String role) {
        return new UsernamePasswordAuthenticationToken("19", "", java.util.List.of(new SimpleGrantedAuthority(role)));
    }

    private CreateClientRequest request() {
        return new CreateClientRequest("CIN-123", "Samira", "El Amrani", LocalDate.of(1988, 1, 1), "MARIE", 1,
                "0600000000", null, "Casablanca", "Casablanca", "Maroc", "COMMERCANT", "Commerçante");
    }

    private UpdateClientRequest updateRequest() {
        return new UpdateClientRequest("0611111111", null, "Rabat", "Artisane", null, "MARIE", 1,
                "Rabat", "Maroc", "COMMERCANT");
    }

    @Configuration
    @EnableMethodSecurity
    static class TestConfiguration {
        @Bean ClientService clientService() { return mock(ClientService.class); }
        @Bean ClientController clientController(ClientService service) { return new ClientController(service); }
    }
}
