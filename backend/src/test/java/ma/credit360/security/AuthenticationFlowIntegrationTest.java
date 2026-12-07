package ma.credit360.security;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.containsInAnyOrder;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.Locale;
import java.util.List;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.SessionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.SessionRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.admin.application.UserPermissionService;
import ma.credit360.modules.admin.api.dto.UpdateUserPermissionsRequest;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Exercises the real login, signed JWT, SQL session lookup, and protected endpoints on credit360_test. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthenticationFlowIntegrationTest {
    private static final String PASSWORD = "Integration-Only-Passphrase-2026!";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository users;
    @Autowired private RoleRepository roles;
    @Autowired private SessionRepository sessions;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtDecoder jwtDecoder;
    @Autowired private JwtEncoder jwtEncoder;
    @Autowired private UserPermissionService individualPermissions;

    @Test
    void realLoginCoversAllRolesProfilePermissionsAndRejectedAuthenticationStates() throws Exception {
        UserEntity administrator = createUser("ADMINISTRATEUR");
        String administratorToken = login(administrator.getEmail());

        mockMvc.perform(get("/api/v1/admin/dashboard").header("Authorization", bearer(administratorToken)))
                .andExpect(status().isOk());
        UserEntity secondAdministrator = createUser("ADMINISTRATEUR");
        String secondAdministratorToken = login(secondAdministrator.getEmail());
        var beforeRestrictions = individualPermissions.view(administrator.getId());
        individualPermissions.replace(administrator.getId(), administrator.getId(),
                new UpdateUserPermissionsRequest(List.of("UC-060"), beforeRestrictions.version()));
        mockMvc.perform(get("/api/v1/admin/dashboard").header("Authorization", bearer(administratorToken)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/dashboard").header("Authorization", bearer(secondAdministratorToken)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", bearer(administratorToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.permissions", org.hamcrest.Matchers.not(hasItem("UC-060"))));
        var afterRestrictions = individualPermissions.view(administrator.getId());
        individualPermissions.replace(administrator.getId(), administrator.getId(),
                new UpdateUserPermissionsRequest(List.of(), afterRestrictions.version()));
        mockMvc.perform(get("/api/v1/admin/dashboard").header("Authorization", bearer(administratorToken)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/types-credits").header("Authorization", bearer(administratorToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(4)))
                .andExpect(jsonPath("$[*].code", containsInAnyOrder("DEMO_IMMOBILIER", "DEMO_CONSO", "DEMO_AUTO", "DEMO_PRO")))
                .andExpect(jsonPath("$[*].annualRate", containsInAnyOrder("4.500000", "6.000000", "5.500000", "7.000000")));
        mockMvc.perform(get("/api/v1/types-credits/DEMO_AUTO/pieces-requises")
                        .header("Authorization", bearer(administratorToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(4)));
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", bearer(administratorToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("administrateur"))
                .andExpect(jsonPath("$.permissions", hasItem("UC-060")))
                .andExpect(jsonPath("$.permissions", hasItem("UC-062")));

        for (String role : List.of("CONSEILLER", "ANALYSTE", "RESPONSABLE")) {
            UserEntity user = createUser(role);
            String token = login(user.getEmail());
            mockMvc.perform(get("/api/v1/auth/me").header("Authorization", bearer(token)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.role").value(role.toLowerCase(Locale.ROOT)))
                    .andExpect(jsonPath("$.permissions", hasItem("UC-060")));
            mockMvc.perform(get("/api/v1/admin/dashboard").header("Authorization", bearer(token)))
                    .andExpect(status().isForbidden());
        }

        String tamperedToken = JwtTestTokens.tamperSignature(administratorToken);
        assertThatThrownBy(() -> jwtDecoder.decode(tamperedToken)).isInstanceOf(JwtException.class);
        mockMvc.perform(get("/api/v1/admin/dashboard")
                        .header("Authorization", bearer(tamperedToken)))
                .andExpect(status().isUnauthorized());

        var decoded = jwtDecoder.decode(administratorToken);
        Instant now = Instant.now();
        String expiredToken = jwtEncoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(),
                JwtClaimsSet.builder().issuer(decoded.getClaimAsString("iss")).subject(decoded.getSubject())
                        .issuedAt(now.minusSeconds(120)).expiresAt(now.minusSeconds(60))
                        .claim("sid", decoded.getClaimAsString("sid")).claim("token_use", "access").build()))
                .getTokenValue();
        mockMvc.perform(get("/api/v1/admin/dashboard").header("Authorization", bearer(expiredToken)))
                .andExpect(status().isUnauthorized());

        UUID sessionId = UUID.fromString(decoded.getClaimAsString("sid"));
        SessionEntity session = sessions.findById(sessionId).orElseThrow();
        session.revoke(OffsetDateTime.now(ZoneOffset.UTC));
        sessions.saveAndFlush(session);
        mockMvc.perform(get("/api/v1/admin/dashboard").header("Authorization", bearer(administratorToken)))
                .andExpect(status().isUnauthorized());

        UserEntity disabled = createUser("ADMINISTRATEUR");
        disabled.updateAdministration(disabled.getEmail(), disabled.getFullName(), disabled.getRole(), false,
                OffsetDateTime.now(ZoneOffset.UTC));
        users.saveAndFlush(disabled);
        long sessionsBeforeDisabledLogin = sessions.count();
        mockMvc.perform(post("/api/v1/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsBytes(java.util.Map.of(
                                "email", disabled.getEmail(), "password", PASSWORD))))
                .andExpect(status().isUnauthorized());
        org.assertj.core.api.Assertions.assertThat(sessions.count()).isEqualTo(sessionsBeforeDisabledLogin);
    }

    private UserEntity createUser(String roleCode) {
        RoleEntity role = roles.findById(roleCode).orElseThrow();
        String email = "auth-flow-" + UUID.randomUUID() + "@example.invalid";
        return users.saveAndFlush(new UserEntity(email, "Utilisateur intégration", passwordEncoder.encode(PASSWORD), role));
    }

    private String login(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsBytes(java.util.Map.of("email", email, "password", PASSWORD))))
                .andExpect(status().isOk()).andReturn();
        JsonNode response = objectMapper.readTree(result.getResponse().getContentAsByteArray());
        return response.required("accessToken").asText();
    }

    private static String bearer(String token) { return "Bearer " + token; }

}
