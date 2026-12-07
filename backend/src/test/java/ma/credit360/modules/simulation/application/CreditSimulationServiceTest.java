package ma.credit360.modules.simulation.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Optional;
import ma.credit360.modules.admin.infrastructure.persistence.entity.CreditProductEntity;
import ma.credit360.modules.admin.infrastructure.persistence.entity.SystemParameterEntity;
import ma.credit360.modules.admin.infrastructure.persistence.repository.CreditProductRepository;
import ma.credit360.modules.admin.infrastructure.persistence.repository.SystemParameterRepository;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.client.application.ClientService;
import ma.credit360.modules.simulation.api.dto.CreateSimulationRequest;
import ma.credit360.modules.simulation.infrastructure.persistence.entity.CreditSimulationEntity;
import ma.credit360.modules.simulation.infrastructure.persistence.repository.CreditSimulationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

class CreditSimulationServiceTest {
    private final CreditProductRepository products = mock(CreditProductRepository.class);
    private final ClientService clients = mock(ClientService.class);
    private final SystemParameterRepository parameters = mock(SystemParameterRepository.class);
    private final CreditSimulationRepository simulations = mock(CreditSimulationRepository.class);
    private final AuditService audit = mock(AuditService.class);
    private final CreditSimulationService service = new CreditSimulationService(products, clients, parameters,
            simulations, new CreditSimulationCalculator(), audit);
    private CreditProductEntity product;

    @BeforeEach
    void setup() {
        product = mock(CreditProductEntity.class);
        when(product.getProductCode()).thenReturn("DEMO_AUTO");
        when(product.getLabel()).thenReturn("Automobile — démonstration PFE");
        when(product.getAnnualRate()).thenReturn(new BigDecimal("5.500000"));
        when(product.getMinAmount()).thenReturn(new BigDecimal("10000.00"));
        when(product.getMaxAmount()).thenReturn(new BigDecimal("800000.00"));
        when(product.getMinDurationMonths()).thenReturn(12);
        when(product.getMaxDurationMonths()).thenReturn(84);
        when(product.isActive()).thenReturn(true);
        when(products.findById("DEMO_AUTO")).thenReturn(Optional.of(product));
        SystemParameterEntity parameter = mock(SystemParameterEntity.class);
        when(parameter.getValueText()).thenReturn("45.000000");
        when(parameters.findByParameterKeyAndActiveTrue(CreditSimulationService.MAX_DEBT_RATIO_PARAMETER))
                .thenReturn(Optional.of(parameter));
        when(simulations.saveAndFlush(any(CreditSimulationEntity.class))).thenAnswer(invocation -> {
            CreditSimulationEntity entity = invocation.getArgument(0);
            ReflectionTestUtils.setField(entity, "id", 71L);
            return entity;
        });
    }

    @Test
    void recalculatesFromActiveDatabaseProductPersistsSnapshotAndAudits() {
        var result = service.create(19L, true, null, request("DEMO_AUTO", null, "100000.00", 36,
                "10000.00", "500.00"));

        assertThat(result.id()).isEqualTo(71L);
        assertThat(result.annualRate()).isEqualTo("5.500000");
        assertThat(result.productLabel()).isEqualTo("Automobile — démonstration PFE");
        assertThat(result.monthlyPayment()).isNotBlank();
        ArgumentCaptor<CreditSimulationEntity> saved = ArgumentCaptor.forClass(CreditSimulationEntity.class);
        verify(simulations).saveAndFlush(saved.capture());
        assertThat(saved.getValue().getProductLabelSnapshot()).isEqualTo("Automobile — démonstration PFE");
        assertThat(saved.getValue().getAnnualRate()).isEqualByComparingTo("5.500000");
        verify(audit).recordAdministrative(19L, "CREDIT_SIMULATION_CREATED", "CREDIT_SIMULATION", "71", "{}");
        verifyNoInteractions(clients);
    }

    @Test
    void associatesOnlyAClientReturnedByTheAccessibleClientService() {
        when(clients.get(19L, true, 42L)).thenReturn(null);

        var result = service.create(19L, true, 42L, request("DEMO_AUTO", 42L, "100000.00", 36,
                "10000.00", "500.00"));

        assertThat(result.clientId()).isEqualTo(42L);
        verify(clients).get(19L, true, 42L);
    }

    @Test
    void rejectsOutOfProductBoundsBeforeAnyMutation() {
        assertThatThrownBy(() -> service.create(19L, true, null, request("DEMO_AUTO", null, "9999.99", 36,
                "10000.00", "0.00"))).isInstanceOf(SimulationException.class);
        verify(simulations, never()).saveAndFlush(any());
        verify(audit, never()).recordAdministrative(any(), any(), any(), any(), any());
    }

    @Test
    void rejectsInactiveOrUnknownProductWithoutWriting() {
        when(product.isActive()).thenReturn(false);
        assertThatThrownBy(() -> service.create(19L, true, null, request("DEMO_AUTO", null, "10000.00", 12,
                "10000.00", "0.00"))).isInstanceOf(SimulationException.class);
        verify(simulations, never()).saveAndFlush(any());
        verify(parameters, never()).findByParameterKeyAndActiveTrue(any());
    }

    private CreateSimulationRequest request(String product, Long clientId, String amount, int duration, String income, String charges) {
        return new CreateSimulationRequest(product, clientId, new BigDecimal(amount), duration,
                new BigDecimal(income), new BigDecimal(charges));
    }
}
