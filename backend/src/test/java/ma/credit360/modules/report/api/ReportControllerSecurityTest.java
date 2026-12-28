package ma.credit360.modules.report.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.nio.charset.StandardCharsets;
import ma.credit360.modules.report.application.ReportExportService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

@SpringJUnitConfig(ReportControllerSecurityTest.TestConfig.class)
class ReportControllerSecurityTest {
    @Autowired ReportController controller;
    @Autowired ReportExportService service;

    @BeforeEach
    void clear() {
        clearInvocations(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-061"})
    void counselorExportsWithinAdvisorScope() {
        var exported = new ReportExportService.ExportedReport("rapport-dossiers.csv", "text/csv;charset=UTF-8",
                "Reference;Client\r\n".getBytes(StandardCharsets.UTF_8));
        when(service.export(9L, true, "dossiers", "EN_ANALYSE", "D-1", "csv")).thenReturn(exported);

        var response = controller.export(jwt(), auth("ROLE_CONSEILLER", "UC-061"), "dossiers", "EN_ANALYSE", "D-1", "csv");

        verify(service).export(9L, true, "dossiers", "EN_ANALYSE", "D-1", "csv");
        assertThat(response.getHeaders().getContentDisposition().getFilename()).isEqualTo("rapport-dossiers.csv");
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-061"})
    void analystExportsWithFullBusinessScope() {
        var exported = new ReportExportService.ExportedReport("rapport-credits.csv", "text/csv;charset=UTF-8",
                "Contrat;Dossier\r\n".getBytes(StandardCharsets.UTF_8));
        when(service.export(9L, false, "credits", null, null, "csv")).thenReturn(exported);

        controller.export(jwt(), auth("ROLE_ANALYSTE", "UC-061"), "credits", null, null, "csv");

        verify(service).export(9L, false, "credits", null, null, "csv");
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER"})
    void exportRequiresUc061Permission() {
        assertThatThrownBy(() -> controller.export(jwt(), auth("ROLE_CONSEILLER"), "dossiers", null, null, "csv"))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    private static Jwt jwt() {
        return Jwt.withTokenValue("t").header("alg", "none").subject("9").build();
    }

    private static UsernamePasswordAuthenticationToken auth(String... authorities) {
        return new UsernamePasswordAuthenticationToken("u", "n/a",
                java.util.Arrays.stream(authorities).map(SimpleGrantedAuthority::new).toList());
    }

    @Configuration
    @EnableMethodSecurity
    static class TestConfig {
        @Bean ReportExportService reportExportService() { return mock(ReportExportService.class); }
        @Bean ReportController reportController(ReportExportService s) { return new ReportController(s); }
    }
}

