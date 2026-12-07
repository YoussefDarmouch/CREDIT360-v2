package ma.credit360.modules.simulation.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.client.api.dto.CreateClientRequest;
import ma.credit360.modules.client.application.ClientService;
import ma.credit360.modules.simulation.api.dto.CreateSimulationRequest;
import ma.credit360.modules.simulation.infrastructure.persistence.repository.CreditSimulationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CreditSimulationIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired CreditSimulationService simulations;
    @Autowired CreditSimulationRepository repository;
    @Autowired ClientService clients;
    @Autowired UserRepository users;
    @Autowired RoleRepository roles;
    @Autowired MockMvc mockMvc;

    private Long counselorA;
    private Long counselorB;

    @BeforeEach
    void guardAndCreateActors() {
        assertThat(jdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
        counselorA = createUser("CONSEILLER");
        counselorB = createUser("CONSEILLER");
    }

    @Test
    void persistsServerCalculationAndHistoricalProductSnapshotWithoutCreatingApplication() {
        int applicationCount = jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_applications", Integer.class);
        var saved = simulations.create(counselorA, true, null,
                request("DEMO_AUTO", null, "100000.00", 36, "10000.00", "500.00"));
        jdbc.update("UPDATE dbo.credit_products SET label=N'Updated catalog label', annual_rate=annual_rate+1 WHERE product_code=N'DEMO_AUTO'");
        var history = simulations.get(counselorA, saved.id());

        assertThat(saved.eligible()).isTrue();
        assertThat(saved.productLabel()).isNotEqualTo("Updated catalog label");
        assertThat(history.productLabel()).isEqualTo(saved.productLabel());
        assertThat(history.annualRate()).isEqualTo(saved.annualRate());
        assertThat(jdbc.queryForObject("SELECT application_id FROM dbo.credit_simulations WHERE id=?", Long.class, saved.id()))
                .isNull();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_applications", Integer.class)).isEqualTo(applicationCount);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE actor_user_id=? AND action_code=N'CREDIT_SIMULATION_CREATED' AND entity_reference=?",
                Integer.class, counselorA, saved.id().toString())).isEqualTo(1);
    }

    @Test
    void storesIneligibleSimulationButDoesNotExposeItToAnotherUser() {
        var saved = simulations.create(counselorA, true, null,
                request("DEMO_AUTO", null, "100000.00", 36, "5000.00", "2000.00"));

        assertThat(saved.eligible()).isFalse();
        assertThat(saved.ineligibilityReason()).isNotBlank();
        assertThat(simulations.history(counselorA, 0, 20).getTotalElements()).isEqualTo(1);
        assertThat(simulations.history(counselorB, 0, 20).getTotalElements()).isZero();
        assertThatThrownBy(() -> simulations.get(counselorB, saved.id()))
                .isInstanceOf(SimulationException.class)
                .hasMessage("Simulation introuvable.");
    }

    @Test
    void requiresAnAccessibleClientAndDoesNotPersistAfterScopeRejection() {
        var client = clients.create(counselorB, new CreateClientRequest("SIM-" + UUID.randomUUID().toString().substring(0, 8),
                "Samira", "Test", LocalDate.of(1988, 1, 1), null, null, "0600000000", null,
                "Casablanca", "Casablanca", "Maroc", "COMMERCANT", "Commerçante"));
        long countBefore = repository.count();

        assertThatThrownBy(() -> simulations.create(counselorA, true, client.id(),
                request("DEMO_AUTO", client.id(), "100000.00", 36, "10000.00", "500.00")))
                .isInstanceOf(ma.credit360.modules.client.application.ClientException.class);
        assertThat(repository.count()).isEqualTo(countBefore);
    }

    @Test
    void rejectsProductBoundsAndNegativeChargesWithoutPersisting() {
        long countBefore = repository.count();
        assertThatThrownBy(() -> simulations.create(counselorA, true, null,
                request("DEMO_AUTO", null, "9999.99", 36, "10000.00", "0.00")))
                .isInstanceOf(SimulationException.class);
        assertThatThrownBy(() -> simulations.create(counselorA, true, null,
                request("DEMO_AUTO", null, "10000.00", 12, "10000.00", "-0.01")))
                .isInstanceOf(SimulationException.class);
        assertThat(repository.count()).isEqualTo(countBefore);
    }

    @Test
    void effectivePermissionDenialReturnsForbiddenWithoutWritingSimulation() throws Exception {
        long countBefore = repository.count();
        mockMvc.perform(post("/api/v1/simulations")
                        .with(csrf())
                        .with(jwt().jwt(token -> token.subject(counselorA.toString()))
                                .authorities(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_CONSEILLER")))
                        .contentType("application/json")
                        .content("""
                                {"productCode":"DEMO_AUTO","clientId":null,"principalAmount":10000.00,
                                 "durationMonths":12,"monthlyIncome":5000.00,"monthlyCharges":0.00}
                                """))
                .andExpect(status().isForbidden());
        assertThat(repository.count()).isEqualTo(countBefore);
    }

    private Long createUser(String roleCode) {
        RoleEntity role = roles.findById(roleCode).orElseThrow();
        String email = "simulation-" + UUID.randomUUID() + "@example.test";
        return users.saveAndFlush(new UserEntity(email, "Simulation integration", "test-only-hash", role)).getId();
    }

    private CreateSimulationRequest request(String code, Long clientId, String principal, int months, String income, String charges) {
        return new CreateSimulationRequest(code, clientId, new BigDecimal(principal), months,
                new BigDecimal(income), new BigDecimal(charges));
    }
}
