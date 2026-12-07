package ma.credit360.modules.credit.api;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import ma.credit360.modules.credit.application.PostDisbursementService;
import ma.credit360.modules.credit.api.dto.DeleteInsuranceRateResultDto;
import ma.credit360.modules.credit.api.dto.UpdateInsuranceRateRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

@SpringJUnitConfig(PostDisbursementRoleSecurityTest.TestConfig.class)
class PostDisbursementRoleSecurityTest {
    @Autowired PostDisbursementController controller;
    @Autowired PostDisbursementService service;

    @BeforeEach void clearPreviousInvocations() { clearInvocations(service); }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-071"})
    void analystCanReadInsuranceWithoutMutationRights() {
        when(service.insurances(9L, false)).thenReturn(java.util.List.of());
        controller.insurances(jwt(), auth("ROLE_ANALYSTE", "UC-071"));
        verify(service).insurances(9L, false);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-054"})
    void analystCannotProposeInsuranceEvenIfMutationPermissionWasGranted() {
        assertThatThrownBy(() -> controller.proposeInsurance(jwt(), auth("ROLE_ANALYSTE", "UC-054"), null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-055"})
    void analystCannotSubscribeInsuranceEvenIfMutationPermissionWasGranted() {
        assertThatThrownBy(() -> controller.subscribe(jwt(), auth("ROLE_ANALYSTE", "UC-055"), "INS-1", null))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> controller.uploadInsuranceConsent(jwt(), auth("ROLE_ANALYSTE", "UC-055"), "INS-1", null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-040"})
    void counselorCannotRecordRepaymentEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.repay(jwt(), auth("ROLE_CONSEILLER", "UC-040"), "CR-1", null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-044"})
    void analystCannotRegisterCollectionActionEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.collectionAction(jwt(), auth("ROLE_ANALYSTE", "UC-044"), 1L, null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-050"})
    void analystCannotRequestGuaranteeReleaseEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.requestRelease(jwt(), auth("ROLE_ANALYSTE", "UC-050"), null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-051", "UC-052", "UC-053"})
    void counselorCannotDecideOrDeliverGuaranteeReleaseEvenIfPermissionsWereGranted() {
        assertThatThrownBy(() -> controller.approveRelease(jwt(), "REL-1", null)).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> controller.refuseRelease(jwt(), "REL-1", null)).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> controller.deliverRelease(jwt(), "REL-1")).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-041"})
    void counselorCannotCloseCreditEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.close(jwt(), auth("ROLE_CONSEILLER", "UC-041"), "CR-1"))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-056"})
    void counselorCannotActivateInsuranceEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.activate(jwt(), "INS-1")).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-047"})
    void counselorCannotApproveTopUpEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.approveTopUp(jwt(), "R-1", null)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-045"})
    void counselorCanReadEligibleTopUpApplicationsForSimulation() {
        when(service.eligibleTopUpApplications(9L, true, "CR-1")).thenReturn(java.util.List.of());
        controller.eligibleTopUpApplications(jwt(), auth("ROLE_CONSEILLER", "UC-045"), "CR-1");
        verify(service).eligibleTopUpApplications(9L, true, "CR-1");
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-046"})
    void counselorCannotCreateTopUpRequestEvenIfPermissionWasGranted() {
        assertThatThrownBy(() -> controller.requestTopUp(jwt(), auth("ROLE_CONSEILLER", "UC-046"), null))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-045"})
    void counselorCannotReadTopUpDecisionQueue() {
        assertThatThrownBy(() -> controller.topUps(jwt(), auth("ROLE_CONSEILLER", "UC-045")))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-045"})
    void analystCannotReadTopUpDecisionQueue() {
        assertThatThrownBy(() -> controller.topUps(jwt(), auth("ROLE_ANALYSTE", "UC-045")))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_RESPONSABLE", "UC-046"})
    void responsibleCanReadTopUpDecisionQueue() {
        when(service.topUps(9L, false)).thenReturn(java.util.List.of());
        controller.topUps(jwt(), auth("ROLE_RESPONSABLE", "UC-046"));
        verify(service).topUps(9L, false);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ADMINISTRATEUR", "UC-046"})
    void administratorCanReadTopUpDecisionQueue() {
        when(service.topUps(9L, false)).thenReturn(java.util.List.of());
        controller.topUps(jwt(), auth("ROLE_ADMINISTRATEUR", "UC-046"));
        verify(service).topUps(9L, false);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-072"})
    void counselorCanReadCertificateWithoutDeliveryPermission() {
        when(service.releaseCertificate(9L, "ML-1", true)).thenReturn(new PostDisbursementService.Download("cert.pdf", new byte[]{1}));
        controller.certificate(jwt(), auth("ROLE_CONSEILLER", "UC-072"), "ML-1");
        verify(service).releaseCertificate(9L, "ML-1", true);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ANALYSTE", "UC-072"})
    void analystCannotReadReleaseCertificateUnderTheApprovedMatrix() {
        assertThatThrownBy(() -> controller.certificate(jwt(), auth("ROLE_ANALYSTE", "UC-072"), "ML-1"))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_CONSEILLER", "UC-070"})
    void nonAdministratorCannotReadCreateUpdateOrDeleteInsuranceRatesEvenIfUc070IsPresent() {
        assertThatThrownBy(() -> controller.insuranceRates(jwt())).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> controller.configureRate(jwt(), "DEMO", null,
                new UpdateInsuranceRateRequest("Demo", java.math.BigDecimal.ONE, true)))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> controller.deleteRate(jwt(), "DEMO", "\"AAAAAA==\""))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ADMINISTRATEUR", "UC-070"})
    void administratorCanConsultAndCreateInsuranceRate() {
        when(service.insuranceRates(9L)).thenReturn(java.util.List.of());
        controller.insuranceRates(jwt());
        verify(service).insuranceRates(9L);

        when(service.configureInsuranceRate(9L, "DEMO", null,
                new UpdateInsuranceRateRequest("Demo", java.math.BigDecimal.ONE, true)))
                .thenReturn(new ma.credit360.modules.credit.api.dto.InsuranceRateDto("DEMO", "Demo",
                        java.math.BigDecimal.ONE, true, "AAAAAA=="));
        controller.configureRate(jwt(), "DEMO", null,
                new UpdateInsuranceRateRequest("Demo", java.math.BigDecimal.ONE, true));
        verify(service).configureInsuranceRate(9L, "DEMO", null,
                new UpdateInsuranceRateRequest("Demo", java.math.BigDecimal.ONE, true));

        when(service.configureInsuranceRate(9L, "DEMO", "\"AAAAAA==\"",
                new UpdateInsuranceRateRequest("Demo modifié", java.math.BigDecimal.ONE, true)))
                .thenReturn(new ma.credit360.modules.credit.api.dto.InsuranceRateDto("DEMO", "Demo modifié",
                        java.math.BigDecimal.ONE, true, "AgAAAA=="));
        controller.configureRate(jwt(), "DEMO", "\"AAAAAA==\"",
                new UpdateInsuranceRateRequest("Demo modifié", java.math.BigDecimal.ONE, true));
        verify(service).configureInsuranceRate(9L, "DEMO", "\"AAAAAA==\"",
                new UpdateInsuranceRateRequest("Demo modifié", java.math.BigDecimal.ONE, true));
    }

    @Test
    @WithMockUser(authorities = {"ROLE_ADMINISTRATEUR", "UC-070"})
    void authorizedAdministratorCanRequestInsuranceRateDeletion() {
        when(service.deleteInsuranceRate(9L, "DEMO", "\"AAAAAA==\"")).thenReturn(
                new DeleteInsuranceRateResultDto(false, true, "Utilisé: désactivation recommandée."));
        controller.deleteRate(jwt(), "DEMO", "\"AAAAAA==\"");
        verify(service).deleteInsuranceRate(9L, "DEMO", "\"AAAAAA==\"");
    }

    private Jwt jwt() { return Jwt.withTokenValue("test").header("alg", "none").claim("sub", "9").build(); }
    private UsernamePasswordAuthenticationToken auth(String... values) {
        return new UsernamePasswordAuthenticationToken("9", "", java.util.Arrays.stream(values).map(SimpleGrantedAuthority::new).toList());
    }

    @Configuration @EnableMethodSecurity
    static class TestConfig {
        @Bean PostDisbursementService postDisbursementService() { return mock(PostDisbursementService.class); }
        @Bean PostDisbursementController postDisbursementController(PostDisbursementService service) { return new PostDisbursementController(service); }
    }
}
