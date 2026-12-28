package ma.credit360.security;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ma.credit360.config.SecurityConfig;
import ma.credit360.modules.auth.application.AuthService;
import ma.credit360.modules.client.application.ClientService;
import ma.credit360.modules.simulation.application.CreditSimulationService;
import ma.credit360.modules.dossier.application.DossierService;
import ma.credit360.modules.dossier.application.WorkflowNotificationService;
import ma.credit360.modules.credit.application.CreditLifecycleService;
import ma.credit360.modules.credit.application.PostDisbursementService;
import ma.credit360.modules.credit.application.GuaranteeService;
import ma.credit360.modules.report.application.ReportExportService;
import ma.credit360.modules.admin.application.AdminService;
import ma.credit360.modules.admin.application.CreditCatalogService;
import ma.credit360.modules.admin.application.UserPermissionService;
import ma.credit360.modules.admin.api.AdminController;
import ma.credit360.modules.admin.api.dto.AdminDashboardDto;
import ma.credit360.modules.auth.infrastructure.security.DatabaseJwtAuthenticationConverter;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

@WebMvcTest
@Import({SecurityConfig.class, ApiSecurityErrorHandler.class, SecurityConfigTest.ProtectedProbe.class, AdminController.class})
@TestPropertySource(properties = "credit360.cors.allowed-origin=http://localhost:4200")
class SecurityConfigTest {
    @MockBean
    private DatabaseJwtAuthenticationConverter jwtAuthenticationConverter;

    @MockBean
    private JwtDecoder jwtDecoder;

    @MockBean
    private AuthService authService;

    @MockBean
    private AdminService adminService;

    @MockBean
    private CreditCatalogService creditCatalogService;

    @MockBean
    private UserPermissionService userPermissionService;

    @MockBean
    private ClientService clientService;

    @MockBean
    private CreditSimulationService creditSimulationService;

    @MockBean
    private DossierService dossierService;

    @MockBean
    private WorkflowNotificationService workflowNotificationService;

    @MockBean
    private CreditLifecycleService creditLifecycleService;

    @MockBean
    private PostDisbursementService postDisbursementService;

    @MockBean
    private GuaranteeService guaranteeService;

    @MockitoBean
    private ReportExportService reportExportService;

    @Autowired
    private MockMvc mockMvc;

    @Test
    void rejectsUnauthenticatedApiRequestsWithStandardErrorShape() throws Exception {
        mockMvc.perform(get("/api/test/protected").header("X-Correlation-Id", "security-check"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"))
                .andExpect(jsonPath("$.correlationId").value("security-check"));
    }

    @Test
    void rejectsAuthenticatedRequestsWithoutTheRequiredPermission() throws Exception {
        mockMvc.perform(get("/api/test/protected").with(user("phase01-test-user")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void permitsARequestWhenTheRequiredDatabasePermissionIsPresent() throws Exception {
        mockMvc.perform(get("/api/test/protected").with(user("phase01-test-user")
                        .authorities(new SimpleGrantedAuthority("UC-005"))))
                .andExpect(status().isOk());
    }

    @Test
    void requiresCsrfForUnsafeAuthenticatedRequests() throws Exception {
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/test/protected").with(user("phase01-test-user")
                                .authorities(new SimpleGrantedAuthority("UC-005"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/test/protected").with(user("phase01-test-user")
                                .authorities(new SimpleGrantedAuthority("UC-005"))).with(csrf()))
                .andExpect(status().isOk());
    }

    @Test
    void allowsIfMatchOnCorsPreflightForClientPatch() throws Exception {
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options("/api/v1/clients/1")
                        .header("Origin", "http://localhost:4200")
                        .header("Access-Control-Request-Method", "PATCH")
                        .header("Access-Control-Request-Headers", "authorization,content-type,if-match,x-xsrf-token"))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers
                        .header().string("Access-Control-Allow-Headers",
                                org.hamcrest.Matchers.containsStringIgnoringCase("if-match")));
    }

    @Test
    void allowsIdempotencyKeyOnCorsPreflightForSimulatedDisbursement() throws Exception {
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options(
                                "/api/v1/dossiers/APP-TEST/mise-en-place")
                        .header("Origin", "http://localhost:4200")
                        .header("Access-Control-Request-Method", "POST")
                        .header("Access-Control-Request-Headers", "authorization,content-type,idempotency-key,x-xsrf-token"))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers
                        .header().string("Access-Control-Allow-Headers",
                                org.hamcrest.Matchers.containsStringIgnoringCase("idempotency-key")))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers
                        .header().string("Access-Control-Allow-Methods",
                                org.hamcrest.Matchers.containsStringIgnoringCase("POST")))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers
                        .header().string("Access-Control-Allow-Credentials", "true"));
    }

    @Test
    void counselorCannotPutInPlaceEvenIfUc037IsPresent() throws Exception {
        mockMvc.perform(post("/api/v1/dossiers/APP-TEST/mise-en-place")
                        .with(jwt().jwt(token -> token.subject("42")).authorities(
                                new SimpleGrantedAuthority("ROLE_CONSEILLER"),
                                new SimpleGrantedAuthority("UC-037")))
                        .with(csrf())
                        .header("Idempotency-Key", "role-check-001"))
                .andExpect(status().isForbidden());

        org.mockito.Mockito.verify(creditLifecycleService, org.mockito.Mockito.never())
                .putInPlace(org.mockito.ArgumentMatchers.anyLong(), org.mockito.ArgumentMatchers.anyBoolean(),
                        org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyString());
    }

    @Test
    void forcedPasswordChangeSessionCanOnlyReachPasswordChangeEndpoint() throws Exception {
        mockMvc.perform(get("/api/test/protected").with(user("temporary-user")
                        .authorities(new SimpleGrantedAuthority("PASSWORD_CHANGE_REQUIRED"),
                                new SimpleGrantedAuthority("UC-005"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/v1/auth/change-password")
                        .with(jwt().jwt(token -> token.subject("42"))
                                .authorities(new SimpleGrantedAuthority("PASSWORD_CHANGE_REQUIRED"),
                                        new SimpleGrantedAuthority("UC-006")))
                        .with(csrf())
                        .contentType("application/json")
                        .content("{\"currentPassword\":\"temporary-passphrase\",\"newPassword\":\"new-secure-passphrase\"}"))
                .andExpect(status().isNoContent());
        org.mockito.Mockito.verify(authService).changePassword(42L, "temporary-passphrase", "new-secure-passphrase");
    }

    @Test
    void adminDashboardRequiresItsDatabasePermission() throws Exception {
        mockMvc.perform(get("/api/v1/admin/dashboard")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_CONSEILLER"),
                                new SimpleGrantedAuthority("UC-060"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/admin/dashboard")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMINISTRATEUR"))))
                .andExpect(status().isForbidden());

        org.mockito.Mockito.when(adminService.dashboard()).thenReturn(
                new AdminDashboardDto(0, 0, 0, java.util.Map.of(), java.util.List.of()));
        mockMvc.perform(get("/api/v1/admin/dashboard")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMINISTRATEUR"),
                                new SimpleGrantedAuthority("UC-060"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").value(0));
    }

    @RestController
    public static class ProtectedProbe {
        @GetMapping("/api/test/protected")
        @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('UC-005')")
        String protectedEndpoint() {
            return "protected";
        }

        @org.springframework.web.bind.annotation.PostMapping("/api/test/protected")
        @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('UC-005')")
        String protectedMutation() { return "protected"; }
    }
}
