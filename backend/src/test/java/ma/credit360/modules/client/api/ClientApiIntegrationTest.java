package ma.credit360.modules.client.api;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ma.credit360.modules.client.ClientTestIds;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.client.api.dto.CreateClientRequest;
import ma.credit360.modules.client.application.ClientService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ClientApiIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired RoleRepository roles;
    @Autowired ClientService clients;

    private Long counselorA;
    private Long counselorB;
    private Long analyst;
    private String suffix;

    @BeforeEach
    void guardAndCreateActors() {
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
        suffix = ClientTestIds.randomSuffix();
        counselorA = user("CONSEILLER", "api-counselor-a-" + suffix + "@example.invalid");
        counselorB = user("CONSEILLER", "api-counselor-b-" + suffix + "@example.invalid");
        analyst = user("ANALYSTE", "api-analyst-" + suffix + "@example.invalid");
    }

    @Test
    void counselorCreatesClientUsingJwtIdentityAndReceivesVersion() throws Exception {
        mvc.perform(post("/api/v1/clients").with(csrf()).with(jwt().jwt(token -> token.subject(counselorA.toString()))
                        .authorities(() -> "ROLE_CONSEILLER", () -> "UC-007"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"nationalId":"API-%s","firstName":"Samira","lastName":"Test","birthDate":"1988-01-01","maritalStatus":"MARIE","dependentsCount":1,"phone":"0600000000","email":null,"address":"Casablanca","city":"Casablanca","country":"Maroc","employmentStatus":"COMMERCANT","profession":"Artisane"}
                        """.formatted(suffix)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.nationalId").value(ClientTestIds.nationalId("API-", suffix)))
                .andExpect(jsonPath("$.version").isNotEmpty());

        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.clients WHERE created_by_user_id=?",
                Integer.class, counselorA)).isEqualTo(1);
    }

    @Test
    void searchAndDetailEnforceCounselorScopeAndHideOtherClients() throws Exception {
        var own = clients.create(counselorA, request(ClientTestIds.nationalId("OWN-", suffix)));
        var foreign = clients.create(counselorB, request(ClientTestIds.nationalId("FOREIGN-", suffix)));

        mvc.perform(get("/api/v1/clients").with(jwt().jwt(token -> token.subject(counselorA.toString()))
                        .authorities(() -> "ROLE_CONSEILLER", () -> "UC-008")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(own.id()));
        mvc.perform(get("/api/v1/clients/{id}", foreign.id()).with(jwt().jwt(token -> token.subject(counselorA.toString()))
                        .authorities(() -> "ROLE_CONSEILLER", () -> "UC-008")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("CLIENT_NOT_FOUND"));
    }

    @Test
    void analystCannotCreateAndInvalidClientInputDoesNotWrite() throws Exception {
        mvc.perform(post("/api/v1/clients").with(csrf()).with(jwt().jwt(token -> token.subject(analyst.toString()))
                        .authorities(() -> "ROLE_ANALYSTE"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"nationalId":"DENIED-%s","firstName":"Test","lastName":"Test","birthDate":"1988-01-01","maritalStatus":"MARIE","dependentsCount":1,"phone":"0600000000","email":null,"address":"Rabat","city":"Rabat","country":"Maroc","employmentStatus":"COMMERCANT","profession":"Commerçant"}
                        """.formatted(suffix)))
                .andExpect(status().isForbidden());

        mvc.perform(post("/api/v1/clients").with(csrf()).with(jwt().jwt(token -> token.subject(counselorA.toString()))
                        .authorities(() -> "ROLE_CONSEILLER", () -> "UC-007"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"nationalId":"","firstName":"","lastName":"","phone":"","email":null,"address":"","profession":""}
                        """))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/v1/clients").with(csrf()).with(jwt().jwt(token -> token.subject(counselorA.toString()))
                        .authorities(() -> "ROLE_CONSEILLER", () -> "UC-007"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"nationalId":"BAD-%s","firstName":"Test","lastName":"Test","birthDate":"1988-01-01","phone":"0600000000","address":"Rabat","city":"Rabat","country":"Maroc","employmentStatus":"UNKNOWN","profession":"Test"}
                        """.formatted(suffix)))
                .andExpect(status().isBadRequest());

        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.clients WHERE created_by_user_id IN (?,?)",
                Integer.class, counselorA, analyst)).isZero();
    }

    @Test
    void updateRequiresMatchingIfMatchAndChangesOnlyContactFields() throws Exception {
        var created = clients.create(counselorA, request(ClientTestIds.nationalId("PATCH-", suffix)));
        mvc.perform(patch("/api/v1/clients/{id}", created.id()).with(csrf())
                        .with(jwt().jwt(token -> token.subject(counselorA.toString()))
                                .authorities(() -> "ROLE_CONSEILLER", () -> "UC-009"))
                        .header("If-Match", "\"" + created.version() + "\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                        {"phone":"0611111111","email":null,"address":"Rabat","city":"Rabat","country":"Maroc","employmentStatus":"INDEPENDANT","profession":"Artisane","maritalStatus":"MARIE","dependentsCount":1,"nationalId":"ATTEMPT-CHANGE","firstName":"Attempt","lastName":"Change"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phone").value("0611111111"))
                .andExpect(jsonPath("$.nationalId").value(ClientTestIds.nationalId("PATCH-", suffix)))
                .andExpect(jsonPath("$.firstName").value("Prénom"));

        mvc.perform(patch("/api/v1/clients/{id}", created.id()).with(csrf())
                        .with(jwt().jwt(token -> token.subject(counselorA.toString()))
                                .authorities(() -> "ROLE_CONSEILLER", () -> "UC-009"))
                        .header("If-Match", "\"" + created.version() + "\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"phone":"0622222222","email":null,"address":"Fès","city":"Fès","country":"Maroc","employmentStatus":"INDEPENDANT","profession":"Artisane"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("STALE_CLIENT_VERSION"));
    }

    private Long user(String roleCode, String email) {
        RoleEntity role = roles.findById(roleCode).orElseThrow();
        return users.saveAndFlush(new UserEntity(email, "API Test", "integration-only-hash", role)).getId();
    }

    private CreateClientRequest request(String nationalId) {
        return new CreateClientRequest(nationalId, "Prénom", "Nom", java.time.LocalDate.of(1985, 5, 20), null, null,
                "0600000000", null, "Casablanca", "Casablanca", "Maroc", "INDEPENDANT", "Artisan");
    }
}
