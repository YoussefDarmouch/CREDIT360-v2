package ma.credit360.modules.dossier.api;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import ma.credit360.modules.dossier.application.DossierService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.PageImpl;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

@SpringJUnitConfig(DossierControllerRoleSecurityTest.TestConfig.class)
class DossierControllerRoleSecurityTest {
    @Autowired DossierController controller;
    @Autowired DossierService service;

    @BeforeEach void clearPreviousInvocations() { clearInvocations(service); }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-012"})
    void counselorCanReadDossierListWithinAdvisorScope() {
        when(service.list(9L, true, null, null, 0, 20)).thenReturn(new PageImpl<>(java.util.List.of()));
        controller.list(jwt(), auth("ROLE_CONSEILLER", "UC-012"), null, null, 0, 20);
        verify(service).list(9L, true, null, null, 0, 20);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_RESPONSABLE", "UC-011"})
    void responsibleCannotCreateCommercialDossierEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.create(jwt(), auth("ROLE_RESPONSABLE", "UC-011"), null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ADMINISTRATEUR", "UC-014"})
    void administratorCannotModifyCommercialDraftEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.update(jwt(), auth("ROLE_ADMINISTRATEUR", "UC-014"), "D-1", "v1", null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-015"})
    void analystCannotUploadCommercialDocumentEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.upload(jwt(), auth("ROLE_ANALYSTE", "UC-015"), "D-1", "v1", 1L, null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_RESPONSABLE", "UC-018"})
    void responsibleCannotSubmitCommercialDossierEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.submit(jwt(), auth("ROLE_RESPONSABLE", "UC-018"), "D-1", "v1"))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ADMINISTRATEUR", "UC-026"})
    void administratorCannotRespondToCommercialComplementEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.respondComplement(jwt(), auth("ROLE_ADMINISTRATEUR", "UC-026"), "D-1", 2L, null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-019"})
    void analystCannotCancelDraftDossierEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.cancel(jwt(), auth("ROLE_ANALYSTE", "UC-019"), "D-1", "v1",
                new ma.credit360.modules.dossier.api.dto.CancelApplicationRequest("Motif")))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-019"})
    void counselorCanCancelDraftDossierWithinAdvisorScope() {
        var dto = mock(ma.credit360.modules.dossier.api.dto.ApplicationDto.class);
        when(dto.version()).thenReturn("v2");
        when(service.cancel(9L, true, "D-1", "v1", "Client désisté")).thenReturn(dto);
        controller.cancel(jwt(), auth("ROLE_CONSEILLER", "UC-019"), "D-1", "v1",
                new ma.credit360.modules.dossier.api.dto.CancelApplicationRequest("Client désisté"));
        verify(service).cancel(9L, true, "D-1", "v1", "Client désisté");
    }

    private Jwt jwt() { return Jwt.withTokenValue("test").header("alg", "none").claim("sub", "9").build(); }
    private UsernamePasswordAuthenticationToken auth(String... values) {
        return new UsernamePasswordAuthenticationToken("9", "", java.util.Arrays.stream(values).map(SimpleGrantedAuthority::new).toList());
    }

    @Configuration @EnableMethodSecurity
    static class TestConfig {
        @Bean DossierService dossierService() { return mock(DossierService.class); }
        @Bean DossierController dossierController(DossierService service) { return new DossierController(service); }
    }
}
