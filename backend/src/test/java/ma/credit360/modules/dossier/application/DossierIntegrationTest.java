package ma.credit360.modules.dossier.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.client.ClientTestIds;
import ma.credit360.modules.client.api.dto.CreateClientRequest;
import ma.credit360.modules.client.application.ClientService;
import ma.credit360.modules.credit.application.CreditLifecycleService;
import ma.credit360.modules.credit.application.PostDisbursementService;
import ma.credit360.modules.credit.application.GuaranteeService;
import ma.credit360.modules.credit.api.dto.GuaranteeAssessmentRequest;
import ma.credit360.modules.credit.api.dto.GuaranteeConstitutionRequest;
import ma.credit360.modules.credit.api.dto.GuaranteeRequirementRequest;
import ma.credit360.modules.credit.application.LocalDemoOtpMailbox;
import ma.credit360.modules.credit.api.dto.OtpChallengeDto;
import ma.credit360.modules.credit.api.dto.RecordRepaymentRequest;
import ma.credit360.modules.credit.api.dto.RepaymentAllocationRequest;
import ma.credit360.modules.credit.api.dto.CreateReleaseRequest;
import ma.credit360.modules.credit.api.dto.ReleaseDecisionRequest;
import ma.credit360.modules.credit.api.dto.InsuranceProposalRequest;
import ma.credit360.modules.credit.api.dto.InsuranceSubscribeRequest;
import ma.credit360.modules.credit.api.dto.UpdateInsuranceRateRequest;
import ma.credit360.modules.credit.api.dto.CreateCollectionActionRequest;
import ma.credit360.modules.credit.api.dto.TopUpSimulationRequest;
import ma.credit360.modules.credit.api.dto.CreateTopUpRequest;
import ma.credit360.modules.dossier.api.dto.CreateApplicationRequest;
import ma.credit360.modules.dossier.api.dto.UpdateApplicationRequest;
import ma.credit360.modules.dossier.api.dto.AnalysisRequest;
import ma.credit360.modules.dossier.api.dto.ComplementRequest;
import ma.credit360.modules.dossier.api.dto.ComplementResponseRequest;
import ma.credit360.modules.dossier.api.dto.DecisionRequest;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.WorkflowNotificationEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.WorkflowNotificationRepository;
import ma.credit360.modules.simulation.api.dto.CreateSimulationRequest;
import ma.credit360.modules.simulation.application.CreditSimulationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "credit360.signatures.demo-mode=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class DossierIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired RoleRepository roles;
    @Autowired ClientService clients;
    @Autowired CreditSimulationService simulations;
    @Autowired DossierService dossiers;
    @Autowired CreditLifecycleService creditLifecycle;
    @Autowired PostDisbursementService postDisbursement;
    @Autowired GuaranteeService guarantees;
    @Autowired LocalDemoOtpMailbox demoOtpMailbox;
    @Autowired ObjectMapper objectMapper;
    @Autowired WorkflowNotificationRepository notifications;
    @Autowired WorkflowNotificationService notificationService;
    @Autowired MockMvc mockMvc;

    private Long counselor;
    private Long clientId;

    @BeforeEach
    void useOnlyTestDatabaseAndCreateOwnedClient() {
        assertThat(jdbc.queryForObject("SELECT DB_NAME()", String.class)).isEqualTo("credit360_test");
        RoleEntity role = roles.findById("CONSEILLER").orElseThrow();
        counselor = users.saveAndFlush(new UserEntity("dossier-" + UUID.randomUUID() + "@example.test",
                "Conseiller dossier test", "integration-only-hash", role)).getId();
        clientId = clients.create(counselor, new CreateClientRequest(ClientTestIds.nationalId("DOSSIER-", ClientTestIds.randomSuffix()),
                "Client", "Dossier", LocalDate.of(1985, 1, 1), null, 0, "0600000000", null,
                "Adresse test", "Casablanca", "Maroc", "SALARIE", "Employé de test")).id();
    }

    @Test
    void createsDraftSnapshotsChecklistAndRejectsIncompleteSubmissionWithoutChangingStatus() {
        var simulation = createSimulation();
        var draft = dossiers.create(counselor, true, new CreateApplicationRequest(clientId, simulation.id()));

        assertThat(draft.status()).isEqualTo("A_COMPLETER");
        assertThat(draft.productCode()).isEqualTo("DEMO_AUTO");
        assertThat(draft.productVersion()).isPositive();
        assertThat(draft.version()).isNotBlank();
        assertThat(draft.requirements()).hasSize(4);
        assertThat(draft.missingRequiredRequirementIds()).hasSize(3);
        assertThat(jdbc.queryForObject("SELECT application_id FROM dbo.credit_simulations WHERE id=?", Long.class, simulation.id()))
                .isEqualTo(draft.id());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE actor_user_id=? AND action_code=N'APPLICATION_DRAFT_CREATED' AND entity_reference=?",
                Integer.class, counselor, draft.reference())).isEqualTo(1);

        assertThatThrownBy(() -> dossiers.submit(counselor, true, draft.reference(), draft.version()))
                .isInstanceOfSatisfying(DossierException.class,
                        exception -> assertThat(exception.getCode()).isEqualTo("APPLICATION_INCOMPLETE"));
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.credit_applications WHERE id=?", String.class, draft.id()))
                .isEqualTo("A_COMPLETER");
    }

    @Test
    void requiredGuaranteeBlocksPlacementUntilResponsibleConfirmsDocumentsThenLinksToCreditOnce() {
        Long analyst=createAnalyst(); Long outsiderAnalyst=createAnalyst(); Long responsible=createRoleUser("RESPONSABLE");
        var request=new CreateApplicationRequest(clientId,createSimulation().id(),java.util.List.of(
                new CreateApplicationRequest.ProposedGuarantee("HYPOTHEQUE","Bien immobilier de démonstration")));
        var draft=dossiers.create(counselor,true,request);
        Long guaranteeId=jdbc.queryForObject("SELECT id FROM dbo.application_guarantees WHERE application_id=?",Long.class,draft.id());
        assertThat(jdbc.queryForObject("SELECT proposed_by_user_id FROM dbo.application_guarantees WHERE id=?",Long.class,guaranteeId)).isEqualTo(counselor);
        assertThatThrownBy(()->guarantees.assess(counselor,"CONSEILLER",guaranteeId,new GuaranteeAssessmentRequest(new BigDecimal("1.00"),LocalDate.now(),null),null))
                .isInstanceOfSatisfying(DossierException.class,e->assertThat(e.getCode()).isEqualTo("PERMISSION_DENIED"));
        for(var requirement:draft.requirements().stream().filter(r->r.required()).toList()) {
            draft=dossiers.upload(counselor,true,draft.reference(),draft.version(),requirement.id(),new MockMultipartFile("file","piece.pdf","application/pdf","%PDF-1.7\nfixture\n%%EOF".getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
        }
        var submitted=dossiers.submit(counselor,true,draft.reference(),draft.version());
        var assigned=dossiers.takeCharge(analyst,submitted.reference(),submitted.version());
        assertThatThrownBy(()->guarantees.list(outsiderAnalyst,false,assigned.reference()))
                .isInstanceOfSatisfying(DossierException.class,e->assertThat(e.getCode()).isEqualTo("ANALYSIS_NOT_ASSIGNED_TO_USER"));
        assertThatThrownBy(()->guarantees.assess(outsiderAnalyst,"ANALYSTE",guaranteeId,new GuaranteeAssessmentRequest(new BigDecimal("250000.00"),LocalDate.now(),null),null))
                .isInstanceOfSatisfying(DossierException.class,e->assertThat(e.getCode()).isEqualTo("ANALYSIS_NOT_ASSIGNED_TO_USER"));
        assertThatThrownBy(()->guarantees.assess(analyst,"ANALYSTE",guaranteeId,new GuaranteeAssessmentRequest(new BigDecimal("250000.00"),LocalDate.now(),null),null))
                .isInstanceOfSatisfying(DossierException.class,e->assertThat(e.getCode()).isEqualTo("GUARANTEE_ASSESSMENT_EVIDENCE_REQUIRED"));
        var evaluationProof=guarantees.uploadDocument(analyst,"ANALYSTE",guaranteeId,"EVALUATION",
                new MockMultipartFile("file","evaluation.pdf","application/pdf","%PDF-1.7\nevaluation\n%%EOF".getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
        guarantees.assess(analyst,"ANALYSTE",guaranteeId,new GuaranteeAssessmentRequest(new BigDecimal("250000.00"),LocalDate.now(),"Evaluation demonstration"),null);
        assertThatThrownBy(()->guarantees.downloadDocument(outsiderAnalyst,"ANALYSTE",false,assigned.reference(),UUID.fromString(evaluationProof.fileId())))
                .isInstanceOfSatisfying(DossierException.class,e->assertThat(e.getCode()).isEqualTo("ANALYSIS_NOT_ASSIGNED_TO_USER"));
        var analysis=dossiers.saveAnalysis(analyst,false,assigned.reference(),assigned.version(),new AnalysisRequest(null));
        var pending=dossiers.completeAnalysis(analyst,false,assigned.reference(),analysis.version());
        var accepted=dossiers.decide(analyst,pending.reference(),pending.version(),"VALIDATION",new DecisionRequest(new BigDecimal("100000.00"),36,new BigDecimal("5.500000"),null));
        var decision=accepted.decisions().getLast();
        var required=guarantees.require(analyst,"ANALYSTE",guaranteeId,new GuaranteeRequirementRequest(decision.id(),new BigDecimal("120000.00")));
        assertThat(required.required()).isTrue();
        assertThatThrownBy(()->guarantees.assertRequiredGuaranteesConstituted(accepted.id()))
                .isInstanceOfSatisfying(DossierException.class,e->assertThat(e.getCode()).isEqualTo("REQUIRED_GUARANTEES_NOT_CONSTITUTED"));

        var proof=guarantees.uploadDocument(responsible,"RESPONSABLE",guaranteeId,"CONSTITUTION",
                new MockMultipartFile("file","inscription.pdf","application/pdf","%PDF-1.7\nproof\n%%EOF".getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
        assertThatThrownBy(()->guarantees.confirmConstitution(analyst,"ANALYSTE",guaranteeId,new GuaranteeConstitutionRequest("REF-INSCRIPTION-TEST",LocalDate.now(),UUID.fromString(proof.fileId()))))
                .isInstanceOfSatisfying(DossierException.class,e->assertThat(e.getCode()).isEqualTo("PERMISSION_DENIED"));
        guarantees.confirmConstitution(responsible,"RESPONSABLE",guaranteeId,new GuaranteeConstitutionRequest("REF-INSCRIPTION-TEST",LocalDate.now(),UUID.fromString(proof.fileId())));
        guarantees.assertRequiredGuaranteesConstituted(accepted.id());
        var credit=insertCredit(accepted.id(),accepted.reference(),"ACTIF",new BigDecimal("100000.00"),new BigDecimal("100000.00"),java.util.List.of(new InstallmentFixture(1,LocalDate.now().plusMonths(1),new BigDecimal("100000.00"),new BigDecimal("500.00"))));
        guarantees.attachRequiredToCredit(responsible,accepted.id(),credit.creditId());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.collaterals WHERE credit_id=? AND application_guarantee_id=? AND secured_amount=?",Integer.class,credit.creditId(),guaranteeId,new BigDecimal("120000.00"))).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.application_guarantees WHERE id=?",String.class,guaranteeId)).isEqualTo("RATTACHEE_AU_CREDIT");
    }

    @Test
    void financialDecisionRejectsAnIneligibleRequiredGuarantee() {
        Long analyst = createAnalyst();
        var submitted = submitCompleteDraft(counselor, new BigDecimal("100000.00"), 36,
                new BigDecimal("10000.00"), new BigDecimal("500.00"), java.util.List.of(
                        new CreateApplicationRequest.ProposedGuarantee("HYPOTHEQUE", "Bien immobilier évalué"),
                        new CreateApplicationRequest.ProposedGuarantee("GAGE", "Véhicule non évalué")));
        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        var guaranteeIds = jdbc.query("SELECT id FROM dbo.application_guarantees WHERE application_id=? ORDER BY id",
                (rs, row) -> rs.getLong(1), submitted.id());
        guarantees.uploadDocument(analyst, "ANALYSTE", guaranteeIds.getFirst(), "EVALUATION",
                new MockMultipartFile("file", "evaluation.pdf", "application/pdf",
                        "%PDF-1.7\nevaluation\n%%EOF".getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
        guarantees.assess(analyst, "ANALYSTE", guaranteeIds.getFirst(),
                new GuaranteeAssessmentRequest(new BigDecimal("250000.00"), LocalDate.now(), "Valeur constatée"), null);
        var analyzed = dossiers.saveAnalysis(analyst, false, submitted.reference(), assigned.version(), new AnalysisRequest(null));
        var pending = dossiers.completeAnalysis(analyst, false, submitted.reference(), analyzed.version());
        var selected = new DecisionRequest.RequiredGuarantee(guaranteeIds.getFirst(), new BigDecimal("25000.00"));
        var invalidUnassessed = new DecisionRequest.RequiredGuarantee(guaranteeIds.getLast(), new BigDecimal("10000.00"));
        var failedDecision = new DecisionRequest(new BigDecimal("100000.00"), 36, new BigDecimal("5.500000"), null,
                java.util.List.of(selected, invalidUnassessed));

        assertThatThrownBy(() -> dossiers.decide(analyst, pending.reference(), pending.version(), "VALIDATION", failedDecision))
                .isInstanceOfSatisfying(DossierException.class,
                        exception -> assertThat(exception.getCode()).isEqualTo("GUARANTEE_ASSESSMENT_REQUIRED"));
    }

    @Test
    void successfulFinancialDecisionStoresSelectedGuaranteeAgainstTheCreatedDecision() {
        Long analyst = createAnalyst();
        var submitted = submitCompleteDraft(counselor, new BigDecimal("100000.00"), 36,
                new BigDecimal("10000.00"), new BigDecimal("500.00"), java.util.List.of(
                        new CreateApplicationRequest.ProposedGuarantee("HYPOTHEQUE", "Bien immobilier évalué")));
        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        Long guaranteeId = jdbc.queryForObject("SELECT id FROM dbo.application_guarantees WHERE application_id=?", Long.class, submitted.id());
        guarantees.uploadDocument(analyst, "ANALYSTE", guaranteeId, "EVALUATION",
                new MockMultipartFile("file", "evaluation.pdf", "application/pdf",
                        "%PDF-1.7\nevaluation\n%%EOF".getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
        guarantees.assess(analyst, "ANALYSTE", guaranteeId,
                new GuaranteeAssessmentRequest(new BigDecimal("250000.00"), LocalDate.now(), "Valeur constatée"), null);
        var analyzed = dossiers.saveAnalysis(analyst, false, submitted.reference(), assigned.version(), new AnalysisRequest(null));
        var pending = dossiers.completeAnalysis(analyst, false, submitted.reference(), analyzed.version());
        var selected = new DecisionRequest.RequiredGuarantee(guaranteeId, new BigDecimal("25000.00"));
        var accepted = dossiers.decide(analyst, pending.reference(), pending.version(), "VALIDATION",
                new DecisionRequest(new BigDecimal("100000.00"), 36, new BigDecimal("5.500000"), null, java.util.List.of(selected)));
        assertThat(accepted.status()).isEqualTo("ACCEPTE");
        Long decisionId = accepted.decisions().getLast().id();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.decision_required_guarantees WHERE decision_id=? AND application_guarantee_id=? AND secured_amount=? AND required_by_user_id=?", Integer.class,
                decisionId, guaranteeId, new BigDecimal("25000.00"), analyst)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE action_code=N'GUARANTEE_REQUIRED' AND entity_reference=?", Integer.class,
                submitted.id().toString())).isEqualTo(1);
    }

    @Test
    void applicationWithoutRequiredGuaranteeCanBePutInPlaceAfterSignatures() {
        Long analyst = createAnalyst();
        Long responsible = createRoleUser("RESPONSABLE");
        var submitted = submitCompleteDraft(counselor, new BigDecimal("100000.00"), 36,
                new BigDecimal("10000.00"), new BigDecimal("500.00"), java.util.List.of());
        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        var analyzed = dossiers.saveAnalysis(analyst, false, submitted.reference(), assigned.version(), new AnalysisRequest(null));
        var pending = dossiers.completeAnalysis(analyst, false, submitted.reference(), analyzed.version());
        var accepted = dossiers.decide(analyst, pending.reference(), pending.version(), "VALIDATION",
                new DecisionRequest(new BigDecimal("100000.00"), 36, new BigDecimal("5.500000"), null));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.decision_required_guarantees WHERE application_guarantee_id IN (SELECT id FROM dbo.application_guarantees WHERE application_id=?)", Integer.class, accepted.id())).isZero();

        creditLifecycle.generateContract(counselor, true, accepted.reference());
        var clientOtp = creditLifecycle.issueChallenge(counselor, true, accepted.reference(), "CLIENT", true);
        var counselorOtp = creditLifecycle.issueChallenge(counselor, true, accepted.reference(), "CONSEILLER", true);
        var responsibleOtp = creditLifecycle.issueChallenge(responsible, false, accepted.reference(), "RESPONSABLE", true);
        assertThat(creditLifecycle.confirm(null, clientOtp.challengeId(), demoOtpMailbox.consume(clientOtp.challengeId()), true).confirmed()).isTrue();
        assertThat(creditLifecycle.confirm(counselor, counselorOtp.challengeId(), demoOtpMailbox.consume(counselorOtp.challengeId()), false).confirmed()).isTrue();
        assertThat(creditLifecycle.confirm(responsible, responsibleOtp.challengeId(), demoOtpMailbox.consume(responsibleOtp.challengeId()), false).allSigned()).isTrue();

        var credit = creditLifecycle.putInPlace(responsible, false, accepted.reference(), "no-guarantee-" + UUID.randomUUID());
        assertThat(credit.id()).isPositive();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.collaterals WHERE credit_id=?", Integer.class, credit.id())).isZero();
    }

    @Test
    void uploadsRequiredDocumentsDownloadsPrivatelyAndSubmitsCompleteDraft() {
        RoleEntity analystRole = roles.findById("ANALYSTE").orElseThrow();
        Long analystId = users.saveAndFlush(new UserEntity("dossier-analyst-" + UUID.randomUUID() + "@example.test",
                "Analyste dossier test", "integration-only-hash", analystRole)).getId();
        var simulation = createSimulation();
        var draft = dossiers.create(counselor, true, new CreateApplicationRequest(clientId, simulation.id()));
        for (var requirement : draft.requirements().stream().filter(item -> item.required()).toList()) {
            byte[] content = ("%PDF-1.7\n" + requirement.label() + "\n%%EOF").getBytes(java.nio.charset.StandardCharsets.US_ASCII);
            draft = dossiers.upload(counselor, true, draft.reference(), draft.version(), requirement.id(),
                    new MockMultipartFile("file", "fixture.pdf", "application/pdf", content));
        }
        assertThat(draft.complete()).isTrue();
        var document = draft.requirements().stream().filter(item -> item.required()).findFirst().orElseThrow()
                .documents().getFirst();
        var download = dossiers.download(counselor, true, draft.reference(), document.id());
        assertThat(download.content()).startsWith("%PDF-1.7".getBytes(java.nio.charset.StandardCharsets.US_ASCII));

        var submitted = dossiers.submit(counselor, true, draft.reference(), draft.version());
        assertThat(submitted.status()).isEqualTo("EN_ANALYSE");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.application_status_history WHERE application_id=? AND new_status=N'EN_ANALYSE'",
                Integer.class, draft.id())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.notifications WHERE application_id=? AND recipient_user_id=? "
                        + "AND notification_type=N'DOSSIER_SOUMIS_ANALYSE'", Integer.class, draft.id(), analystId)).isEqualTo(1);
    }

    @Test
    void editsOnlyDraftFinancialsWithTheCurrentRowVersion() {
        var simulation = createSimulation();
        var draft = dossiers.create(counselor, true, new CreateApplicationRequest(clientId, simulation.id()));
        var updated = dossiers.update(counselor, true, draft.reference(), draft.version(),
                new UpdateApplicationRequest(new BigDecimal("120000.00"), 48,
                        new BigDecimal("12000.00"), new BigDecimal("800.00")));
        assertThat(updated.requestedAmount()).isEqualByComparingTo("120000.00");
        assertThat(updated.version()).isNotEqualTo(draft.version());
        assertThat(jdbc.queryForObject("SELECT application_id FROM dbo.credit_simulations WHERE id=?", Long.class, simulation.id())).isNull();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_simulations WHERE application_id=? AND principal_amount=120000.00",
                Integer.class, draft.id())).isEqualTo(1);
        assertThatThrownBy(() -> dossiers.update(counselor, true, draft.reference(), draft.version(),
                new UpdateApplicationRequest(new BigDecimal("130000.00"), 48,
                        new BigDecimal("12000.00"), new BigDecimal("800.00"))))
                .isInstanceOfSatisfying(DossierException.class,
                        exception -> assertThat(exception.getCode()).isEqualTo("STALE_APPLICATION_VERSION"));
    }

    @Test
    void advisorListAndDetailDoNotExposeAnotherAdvisorsDossier() {
        var simulation = createSimulation();
        var draft = dossiers.create(counselor, true, new CreateApplicationRequest(clientId, simulation.id()));
        RoleEntity role = roles.findById("CONSEILLER").orElseThrow();
        Long anotherAdvisor = users.saveAndFlush(new UserEntity("dossier-other-" + UUID.randomUUID() + "@example.test",
                "Second conseiller", "integration-only-hash", role)).getId();

        assertThat(dossiers.list(counselor, true, draft.reference(), null, 0, 20).getTotalElements()).isEqualTo(1);
        assertThat(dossiers.list(anotherAdvisor, true, null, null, 0, 20).getTotalElements()).isZero();
        assertThatThrownBy(() -> dossiers.get(anotherAdvisor, true, draft.reference()))
                .isInstanceOfSatisfying(DossierException.class,
                        exception -> assertThat(exception.getStatus().value()).isEqualTo(403));
    }

    @Test
    void removesDocumentLogicallyAndKeepsTheRequirementIncomplete() {
        var simulation = createSimulation();
        var draft = dossiers.create(counselor, true, new CreateApplicationRequest(clientId, simulation.id()));
        var required = draft.requirements().stream().filter(item -> item.required()).findFirst().orElseThrow();
        draft = dossiers.upload(counselor, true, draft.reference(), draft.version(), required.id(),
                new MockMultipartFile("file", "fixture.pdf", "application/pdf", "%PDF-1.7\n%%EOF"
                        .getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
        Long documentId = draft.requirements().stream().filter(item -> item.id().equals(required.id()))
                .findFirst().orElseThrow().documents().getFirst().id();

        var afterRemoval = dossiers.removeDocument(counselor, true, draft.reference(), draft.version(), documentId);
        assertThat(afterRemoval.requirements().stream().filter(item -> item.id().equals(required.id()))
                .findFirst().orElseThrow().complete()).isFalse();
        assertThat(jdbc.queryForObject("SELECT removed_at FROM dbo.submitted_documents WHERE id=?",
                java.time.OffsetDateTime.class, documentId)).isNotNull();
    }

    @Test
    void realApiEnforcesEffectiveAuthorityAndCreatesDraftFromSimulation() throws Exception {
        var simulation = createSimulation();
        long before = jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_applications", Long.class);
        mockMvc.perform(post("/api/v1/dossiers").with(csrf())
                        .with(jwt().jwt(token -> token.subject(counselor.toString()))
                                .authorities(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_CONSEILLER")))
                        .contentType("application/json").content("{\"clientId\":" + clientId + ",\"simulationId\":" + simulation.id() + "}"))
                .andExpect(status().isForbidden());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_applications", Long.class)).isEqualTo(before);

        mockMvc.perform(post("/api/v1/dossiers").with(csrf())
                        .with(jwt().jwt(token -> token.subject(counselor.toString()))
                                .authorities(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_CONSEILLER"),
                                        new org.springframework.security.core.authority.SimpleGrantedAuthority("UC-011")))
                        .contentType("application/json").content("{\"clientId\":" + clientId + ",\"simulationId\":" + simulation.id() + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("A_COMPLETER"))
                .andExpect(jsonPath("$.complete").value(false));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_applications", Long.class)).isEqualTo(before + 1);
    }

    @Test
    void advisorDashboardAndDossierReadsRequireBothRoleAndEffectivePermission() throws Exception {
        mockMvc.perform(get("/api/v1/dashboard").with(jwt().jwt(token -> token.subject(counselor.toString()))
                        .authorities(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_CONSEILLER"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/dashboard").with(jwt().jwt(token -> token.subject(counselor.toString()))
                        .authorities(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_CONSEILLER"),
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("UC-060"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessibleClients").isNumber());
    }

    @Test
    void analystClaimsQueueCompletesSolvencyAnalysisAndMovesApplicationToDecision() {
        var analyst = createAnalyst();
        var submitted = submitCompleteDraft();
        assertThat(dossiers.analysisQueue(analyst, null, "EN_ANALYSE", 0, 20, false, true).getTotalElements()).isEqualTo(1);

        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        assertThat(assigned.status()).isEqualTo("EN_COURS");
        assertThat(assigned.assignedAnalystUserId()).isEqualTo(analyst);
        Long otherAnalyst = createAnalyst();
        assertThatThrownBy(() -> dossiers.takeCharge(otherAnalyst, submitted.reference(), submitted.version()))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("STALE_APPLICATION_VERSION"));

        var analyzed = dossiers.saveAnalysis(analyst, false, submitted.reference(), assigned.version(), new AnalysisRequest("Vérification des revenus"));
        assertThat(analyzed.analyses()).hasSize(1);
        assertThat(new BigDecimal(analyzed.analyses().getFirst().estimatedMonthlyPayment())).isPositive();
        assertThat(analyzed.analyses().getFirst().debtRatio()).isNotBlank();
        var completed = dossiers.completeAnalysis(analyst, false, submitted.reference(), analyzed.version());
        assertThat(completed.status()).isEqualTo("EN_ATTENTE_DECISION");
        assertThat(completed.statusHistory()).anyMatch(event -> "ANALYSIS_COMPLETED".equals(event.actionCode()));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.application_analyses WHERE application_id=? AND completed=1", Integer.class, submitted.id())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE entity_reference=? AND action_code=N'APPLICATION_ANALYSIS_COMPLETED'", Integer.class, submitted.reference())).isEqualTo(1);
    }

    @Test
    void onlyAssignedAnalystCanEditTheAnalysis() {
        Long analyst = createAnalyst(); Long otherAnalyst = createAnalyst();
        var submitted = submitCompleteDraft();
        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        assertThatThrownBy(() -> dossiers.saveAnalysis(otherAnalyst, false, submitted.reference(), assigned.version(), new AnalysisRequest("hors affectation")))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getStatus().value()).isEqualTo(403));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.application_analyses WHERE application_id=?", Integer.class, submitted.id())).isZero();
        var released = dossiers.releaseCharge(analyst, false, submitted.reference(), assigned.version());
        assertThat(released.status()).isEqualTo("EN_ANALYSE");
        assertThat(released.assignedAnalystUserId()).isNull();
    }

    @Test
    void analystComplementRoundTripReturnsApplicationToUnassignedAnalysisQueue() {
        Long analyst = createAnalyst();
        var submitted = submitCompleteDraft();
        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        Long requirementId = assigned.requirements().stream().filter(r -> r.required()).findFirst().orElseThrow().id();

        var requested = dossiers.requestComplement(analyst, false, submitted.reference(), assigned.version(),
                new ComplementRequest("Justificatif à actualiser", java.util.List.of(requirementId)));
        assertThat(requested.status()).isEqualTo("COMPLEMENT_REQUIS");
        var responded = dossiers.respondComplement(counselor, true, submitted.reference(),
                requested.complements().getFirst().id(), new ComplementResponseRequest("Pièce transmise au dossier"));
        assertThat(responded.complements().getFirst().status()).isEqualTo("REPONDU");
        assertThat(responded.version()).isNotEqualTo(requested.version());
        var closed = dossiers.closeComplement(analyst, false, submitted.reference(), responded.version(),
                responded.complements().getFirst().id());
        assertThat(closed.status()).isEqualTo("EN_ANALYSE");
        assertThat(closed.assignedAnalystUserId()).isNull();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.application_status_history WHERE application_id=? AND action_code=N'COMPLEMENTS_CLOSED'", Integer.class, submitted.id())).isEqualTo(1);
    }

    @Test
    void analystDecisionUsesConfiguredMadAuthorizationAndForbidsSelfValidation() {
        Long analyst = createAnalyst();
        var submitted = submitCompleteDraft();
        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        var analyzed = dossiers.saveAnalysis(analyst, false, submitted.reference(), assigned.version(), new AnalysisRequest(null));
        var pending = dossiers.completeAnalysis(analyst, false, submitted.reference(), analyzed.version());
        var authorization = dossiers.decisionAuthorization(analyst, false, pending.reference());
        assertThat(authorization.authorized()).isTrue();
        assertThat(authorization.requiredRole()).isNull();

        var accepted = dossiers.decide(analyst, pending.reference(), pending.version(), "VALIDATION",
                new DecisionRequest(new BigDecimal("100000.00"), 36, new BigDecimal("5.500000"), null));
        assertThat(accepted.status()).isEqualTo("ACCEPTE");
        assertThat(accepted.decisions()).singleElement().satisfies(decision -> {
            assertThat(decision.currencyCode()).isEqualTo("MAD");
            assertThat(new BigDecimal(decision.authorizationSnapshotAmount())).isEqualByComparingTo("100000.00");
        });
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.notifications WHERE application_id=? AND recipient_user_id=? AND notification_type=N'APPLICATION_DECISION'", Integer.class, submitted.id(), counselor)).isEqualTo(1);
    }

    @Test
    void eligibleApplicationAboveAnalystThresholdIsEscalatedToConfiguredResponsibleRole() {
        Long analyst = createAnalyst(); Long responsible = createRoleUser("RESPONSABLE");
        var submitted = submitCompleteDraft(new BigDecimal("600000.00"), 60,
                new BigDecimal("80000.00"), new BigDecimal("5000.00"));
        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        var analyzed = dossiers.saveAnalysis(analyst, false, submitted.reference(), assigned.version(), new AnalysisRequest(null));
        assertThat(analyzed.analyses().getFirst().eligible()).isTrue();
        var pending = dossiers.completeAnalysis(analyst, false, submitted.reference(), analyzed.version());
        var authorization = dossiers.decisionAuthorization(analyst, false, pending.reference());
        assertThat(authorization.authorized()).isFalse();
        assertThat(authorization.requiredRole()).isEqualTo("RESPONSABLE");

        var escalated = dossiers.escalateDecision(analyst, pending.reference(), pending.version());
        assertThat(escalated.status()).isEqualTo("EN_ATTENTE_DECISION");
        assertThat(escalated.version()).isNotEqualTo(pending.version());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.notifications WHERE application_id=? AND recipient_user_id=? AND notification_type=N'DECISION_ESCALATED'", Integer.class, submitted.id(), responsible)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE entity_reference=? AND action_code=N'APPLICATION_DECISION_ESCALATED'", Integer.class, submitted.reference())).isEqualTo(1);

        var responsibleAuthorization = dossiers.decisionAuthorization(responsible, false, escalated.reference());
        assertThat(responsibleAuthorization.authorized()).isTrue();
        assertThat(responsibleAuthorization.currentRole()).isEqualTo("RESPONSABLE");
        assertThat(responsibleAuthorization.maximumAmount()).isEqualByComparingTo("2000000.00");
        var accepted = dossiers.decide(responsible, escalated.reference(), escalated.version(), "VALIDATION",
                new DecisionRequest(new BigDecimal("600000.00"), 60, new BigDecimal("5.500000"), null));
        assertThat(accepted.status()).isEqualTo("ACCEPTE");
        assertThat(accepted.decisions()).singleElement().satisfies(decision -> {
            assertThat(decision.decidedByUserId()).isEqualTo(responsible);
            assertThat(decision.currencyCode()).isEqualTo("MAD");
            assertThat(new BigDecimal(decision.authorizationSnapshotAmount())).isEqualByComparingTo("600000.00");
        });
    }

    @Test
    void displayedEscalationRoleSkipsAuthorizationOutsideItsEffectivePeriod() {
        Long analyst = createAnalyst();
        Long responsible = createRoleUser("RESPONSABLE");
        var submitted = submitCompleteDraft(new BigDecimal("600000.00"), 60,
                new BigDecimal("80000.00"), new BigDecimal("5000.00"));
        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        var analyzed = dossiers.saveAnalysis(analyst, false, submitted.reference(), assigned.version(), new AnalysisRequest(null));
        var pending = dossiers.completeAnalysis(analyst, false, submitted.reference(), analyzed.version());

        jdbc.update("UPDATE dbo.financial_authorizations SET effective_from=DATEADD(DAY,1,SYSDATETIMEOFFSET()) "
                + "WHERE role_code=N'RESPONSABLE' AND active=1");
        var authorization = dossiers.decisionAuthorization(analyst, false, pending.reference());

        assertThat(authorization.authorized()).isFalse();
        assertThat(authorization.requiredRole()).isEqualTo("ADMINISTRATEUR");
        assertThat(authorization.reason()).contains("ADMINISTRATEUR");
        assertThatThrownBy(() -> dossiers.decide(responsible, pending.reference(), pending.version(), "VALIDATION",
                new DecisionRequest(new BigDecimal("600000.00"), 60, new BigDecimal("5.500000"), null)))
                .isInstanceOfSatisfying(DossierException.class,
                        exception -> assertThat(exception.getCode()).isEqualTo("FINANCIAL_AUTHORIZATION_REQUIRED"));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.application_decisions WHERE application_id=?",
                Integer.class, submitted.id())).isZero();
    }

    @Test
    void acceptedApplicationUsesImmutableTripartiteOtpContractAndCreatesSimulatedSchedule() throws Exception {
        Long analyst = createAnalyst();
        Long responsible = createRoleUser("RESPONSABLE");
        var submitted = submitCompleteDraft(counselor, new BigDecimal("100000.00"), 36,
                new BigDecimal("10000.00"), new BigDecimal("500.00"), java.util.List.of(
                        new CreateApplicationRequest.ProposedGuarantee("HYPOTHEQUE", "Bien immobilier de démonstration")));
        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        var analyzed = dossiers.saveAnalysis(analyst, false, submitted.reference(), assigned.version(), new AnalysisRequest(null));
        var pending = dossiers.completeAnalysis(analyst, false, submitted.reference(), analyzed.version());
        var accepted = dossiers.decide(analyst, pending.reference(), pending.version(), "VALIDATION",
                new DecisionRequest(new BigDecimal("100000.00"), 36, new BigDecimal("5.500000"), null));
        Long guaranteeId=jdbc.queryForObject("SELECT id FROM dbo.application_guarantees WHERE application_id=?",Long.class,accepted.id());
        mockMvc.perform(post("/api/v1/dossiers/"+accepted.reference()+"/garanties/"+guaranteeId+"/evaluations").with(csrf())
                        .with(jwt().jwt(token->token.subject(counselor.toString())).authorities(
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_CONSEILLER"),
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("UC-074")))
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"value\":1.00,\"assessedOn\":\""+LocalDate.now()+"\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/dossiers/"+accepted.reference()+"/garanties/"+guaranteeId+"/constitution").with(csrf())
                        .with(jwt().jwt(token->token.subject(analyst.toString())).authorities(
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_ANALYSTE"),
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("UC-076")))
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"registrationReference\":\"TEST\",\"registeredOn\":\""+LocalDate.now()+"\",\"proofFileId\":\""+UUID.randomUUID()+"\"}"))
                .andExpect(status().isForbidden());
        guarantees.uploadDocument(analyst,"ANALYSTE",guaranteeId,"EVALUATION",
                new MockMultipartFile("file","evaluation.pdf","application/pdf","%PDF-1.7\nevaluation\n%%EOF".getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
        guarantees.assess(analyst,"ANALYSTE",guaranteeId,new GuaranteeAssessmentRequest(new BigDecimal("250000.00"),LocalDate.now(),"Évaluation de démonstration"),null);
        guarantees.require(analyst,"ANALYSTE",guaranteeId,new GuaranteeRequirementRequest(accepted.decisions().getLast().id(),new BigDecimal("10000.00")));
        var constitutionProof=guarantees.uploadDocument(responsible,"RESPONSABLE",guaranteeId,"CONSTITUTION",
                new MockMultipartFile("file","inscription.pdf","application/pdf","%PDF-1.7\nproof\n%%EOF".getBytes(java.nio.charset.StandardCharsets.US_ASCII)));

        var firstContract = creditLifecycle.generateContract(counselor, true, accepted.reference());
        String challengeResponse = mockMvc.perform(post("/api/v1/dossiers/" + accepted.reference() + "/signatures/CLIENT/otp")
                        .with(csrf())
                        .with(jwt().jwt(token -> token.subject(counselor.toString())).authorities(
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_CONSEILLER"),
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("UC-035"))))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.deliveryMode").value("LOCAL_OUTBOX"))
                .andExpect(jsonPath("$.demoCode").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        OtpChallengeDto staleChallenge = objectMapper.readValue(challengeResponse, OtpChallengeDto.class);
        String staleCode = demoOtpMailbox.consume(staleChallenge.challengeId());
        var contract = creditLifecycle.generateContract(counselor, true, accepted.reference());
        assertThat(contract.revision()).isEqualTo(firstContract.revision() + 1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.application_documents WHERE application_id=? AND document_type=N'CONTRAT'",
                Integer.class, submitted.id())).isEqualTo(2);
        var staleConfirmation = creditLifecycle.confirm(null, staleChallenge.challengeId(), staleCode, true);
        assertThat(staleConfirmation.confirmed()).isFalse();
        assertThat(staleConfirmation.errorCode()).isEqualTo("CONTRACT_NO_LONGER_CURRENT");
        var download = creditLifecycle.currentContract(counselor, true, accepted.reference());
        assertThat(download.bytes()).startsWith("%PDF-1.4".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        assertThat(contract.sha256()).isEqualTo(java.util.HexFormat.of().formatHex(
                java.security.MessageDigest.getInstance("SHA-256").digest(download.bytes())));

        var clientOtp = creditLifecycle.issueChallenge(counselor, true, accepted.reference(), "CLIENT", true);
        var counselorOtp = creditLifecycle.issueChallenge(counselor, true, accepted.reference(), "CONSEILLER", true);
        var responsibleOtp = creditLifecycle.issueChallenge(responsible, false, accepted.reference(), "RESPONSABLE", true);
        String clientCode = demoOtpMailbox.consume(clientOtp.challengeId());
        String counselorCode = demoOtpMailbox.consume(counselorOtp.challengeId());
        String responsibleCode = demoOtpMailbox.consume(responsibleOtp.challengeId());
        assertThat(clientCode).matches("\\d{6}");
        assertThat(jdbc.queryForObject("SELECT otp_digest FROM dbo.signature_challenges WHERE id=?", byte[].class,
                clientOtp.challengeId())).isNotEqualTo(clientCode.getBytes(java.nio.charset.StandardCharsets.US_ASCII));

        String wrongCode = "000000".equals(clientCode) ? "000001" : "000000";
        var rejected = creditLifecycle.confirm(null, clientOtp.challengeId(), wrongCode, true);
        assertThat(rejected.confirmed()).isFalse();
        assertThat(rejected.errorCode()).isEqualTo("OTP_INVALID");
        assertThat(creditLifecycle.confirm(null, clientOtp.challengeId(), clientCode, true).confirmed()).isTrue();
        assertThat(creditLifecycle.confirm(counselor, counselorOtp.challengeId(), counselorCode, false).confirmed()).isTrue();
        var lastSignature = creditLifecycle.confirm(responsible, responsibleOtp.challengeId(), responsibleCode, false);
        assertThat(lastSignature.confirmed()).isTrue();
        assertThat(lastSignature.allSigned()).isTrue();
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.credit_applications WHERE id=?", String.class, submitted.id()))
                .isEqualTo("SIGNE");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.digital_signatures WHERE document_id=?", Integer.class,
                contract.documentId())).isEqualTo(3);

        assertThatThrownBy(() -> creditLifecycle.putInPlace(counselor, true, accepted.reference(),
                "counselor-" + UUID.randomUUID()))
                .isInstanceOfSatisfying(DossierException.class,
                        exception -> assertThat(exception.getCode()).isEqualTo("PERMISSION_DENIED"));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.disbursement_operations WHERE application_id=?",
                Integer.class, submitted.id())).isZero();

        assertThatThrownBy(() -> creditLifecycle.putInPlace(responsible,false,accepted.reference(),"missing-guarantee-"+UUID.randomUUID()))
                .isInstanceOfSatisfying(DossierException.class,e->assertThat(e.getCode()).isEqualTo("REQUIRED_GUARANTEES_NOT_CONSTITUTED"));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.disbursement_operations WHERE application_id=?",Integer.class,submitted.id())).isZero();
        guarantees.confirmConstitution(responsible,"RESPONSABLE",guaranteeId,new GuaranteeConstitutionRequest("REF-INSCRIPTION-PFE",LocalDate.now(),UUID.fromString(constitutionProof.fileId())));

        String idempotencyKey = "bloc4-" + UUID.randomUUID();
        var credit = creditLifecycle.putInPlace(responsible, false, accepted.reference(), idempotencyKey);
        var replay = creditLifecycle.putInPlace(responsible, false, accepted.reference(), idempotencyKey);
        assertThat(credit.id()).isEqualTo(replay.id());
        assertThatThrownBy(() -> creditLifecycle.putInPlace(responsible, false, accepted.reference(), "different-" + UUID.randomUUID()))
                .isInstanceOfSatisfying(DossierException.class,
                        exception -> assertThat(exception.getCode()).isEqualTo("DISBURSEMENT_ALREADY_PROCESSED"));
        assertThat(credit.monthlyPayment()).isPositive();
        assertThat(jdbc.queryForObject("SELECT execution_mode FROM dbo.disbursement_operations WHERE application_id=?",
                String.class, submitted.id())).isEqualTo("SIMULATION");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.installments i JOIN dbo.credits c ON c.id=i.credit_id WHERE c.id=?",
                Integer.class, credit.id())).isEqualTo(36);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.collaterals WHERE credit_id=? AND application_guarantee_id=? AND secured_amount=?",Integer.class,credit.id(),guaranteeId,new BigDecimal("10000.00"))).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT SUM(principal_due) FROM dbo.installments WHERE credit_id=?",
                BigDecimal.class, credit.id())).isEqualByComparingTo("100000.00");
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.credit_applications WHERE id=?", String.class, submitted.id()))
                .isEqualTo("MIS_EN_PLACE");

        BigDecimal firstPrincipal = jdbc.queryForObject("SELECT principal_due FROM dbo.installments WHERE credit_id=? AND installment_number=1",
                BigDecimal.class, credit.id());
        BigDecimal firstInterest = jdbc.queryForObject("SELECT interest_due FROM dbo.installments WHERE credit_id=? AND installment_number=1",
                BigDecimal.class, credit.id());
        BigDecimal firstPayment = firstPrincipal.add(firstInterest);
        var repaymentRequest = new RecordRepaymentRequest("PAY-" + UUID.randomUUID(), firstPayment,
                java.util.List.of(new RepaymentAllocationRequest(1, firstPrincipal, firstInterest)));
        var receipt = postDisbursement.recordRepayment(responsible, false, credit.reference(), repaymentRequest);
        var replayReceipt = postDisbursement.recordRepayment(responsible, false, credit.reference(), repaymentRequest);
        assertThat(replayReceipt.id()).isEqualTo(receipt.id());
        assertThat(jdbc.queryForObject("SELECT outstanding_principal FROM dbo.credits WHERE id=?", BigDecimal.class, credit.id()))
                .isEqualByComparingTo(new BigDecimal("100000.00").subtract(firstPrincipal));
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.installments WHERE credit_id=? AND installment_number=1",
                String.class, credit.id())).isEqualTo("PAYEE");
        assertThatThrownBy(() -> postDisbursement.closeCredit(responsible, false, credit.reference()))
                .isInstanceOfSatisfying(DossierException.class,
                        exception -> assertThat(exception.getCode()).isIn("CREDIT_BALANCE_REMAINS", "CREDIT_OBLIGATIONS_REMAIN"));
    }

    @Test
    void repaymentAllocationsAreIdempotentAndCreditClosesOnlyAfterAllPrincipalAndInterestAreSettled() {
        Long responsible = createRoleUser("RESPONSABLE");
        var fixture = createCreditFixture("MIS_EN_PLACE", "ACTIF", new BigDecimal("1000.00"), new BigDecimal("1000.00"),
                new InstallmentFixture(1, LocalDate.now().minusDays(10), new BigDecimal("600.00"), new BigDecimal("10.00")),
                new InstallmentFixture(2, LocalDate.now().minusDays(5), new BigDecimal("400.00"), new BigDecimal("5.00")));
        Long activeCollateral=jdbc.queryForObject("INSERT dbo.collaterals(credit_id,collateral_type,description) OUTPUT INSERTED.id VALUES(?,N'GAGE',N'Garantie clôture test')",Long.class,fixture.creditId());

        assertThatThrownBy(() -> postDisbursement.closeCredit(responsible, false, fixture.creditReference()))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("CREDIT_BALANCE_REMAINS"));
        var firstRequest = new RecordRepaymentRequest("PAY-A-" + UUID.randomUUID(), new BigDecimal("610.00"),
                java.util.List.of(new RepaymentAllocationRequest(1, new BigDecimal("600.00"), new BigDecimal("10.00"))));
        var first = postDisbursement.recordRepayment(responsible, false, fixture.creditReference(), firstRequest);
        assertThat(postDisbursement.recordRepayment(responsible, false, fixture.creditReference(), firstRequest).id()).isEqualTo(first.id());
        assertThatThrownBy(() -> postDisbursement.closeCredit(responsible, false, fixture.creditReference()))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isIn("CREDIT_BALANCE_REMAINS", "CREDIT_OBLIGATIONS_REMAIN"));

        var secondRequest = new RecordRepaymentRequest("PAY-B-" + UUID.randomUUID(), new BigDecimal("405.00"),
                java.util.List.of(new RepaymentAllocationRequest(2, new BigDecimal("400.00"), new BigDecimal("5.00"))));
        postDisbursement.recordRepayment(responsible, false, fixture.creditReference(), secondRequest);
        assertThat(postDisbursement.closeCredit(responsible, false, fixture.creditReference()).status()).isEqualTo("SOLDE");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.repayments WHERE credit_id=?", Integer.class, fixture.creditId())).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.installments WHERE credit_id=? AND status_code=N'PAYEE'", Integer.class, fixture.creditId())).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.credit_applications WHERE id=?", String.class, fixture.applicationId())).isEqualTo("SOLDE");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE entity_type=N'CREDIT' AND entity_reference=? AND action_code=N'CREDIT_CLOSED'", Integer.class, fixture.creditReference())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.release_requests WHERE collateral_id=? AND trigger_source=N'CLOTURE_SYSTEME'",Integer.class,activeCollateral)).isEqualTo(1);
    }

    @Test
    void delinquencyDetectionCreatesOneAlertAtEachDocumentedThirtySixtyAndNinetyDayLevel() {
        Long responsible = createRoleUser("RESPONSABLE");
        LocalDate reference = LocalDate.of(2026, 12, 7);
        var fixture = createCreditFixture("MIS_EN_PLACE", "ACTIF", new BigDecimal("400.00"), new BigDecimal("400.00"),
                new InstallmentFixture(1, reference.minusDays(29), new BigDecimal("100.00"), BigDecimal.ZERO.setScale(2)),
                new InstallmentFixture(2, reference.minusDays(30), new BigDecimal("100.00"), BigDecimal.ZERO.setScale(2)),
                new InstallmentFixture(3, reference.minusDays(60), new BigDecimal("100.00"), BigDecimal.ZERO.setScale(2)),
                new InstallmentFixture(4, reference.minusDays(90), new BigDecimal("100.00"), BigDecimal.ZERO.setScale(2)));

        postDisbursement.detectDelinquencies(reference);
        var levels = jdbc.query("SELECT i.installment_number,d.level_code,d.days_late_at_last_check FROM dbo.installments i "
                        + "LEFT JOIN dbo.delinquency_alerts d ON d.installment_id=i.id WHERE i.credit_id=? ORDER BY i.installment_number",
                (rs, row) -> new Object[]{rs.getInt(1), rs.getString(2), rs.getInt(3)}, fixture.creditId());
        assertThat(levels).hasSize(4);
        assertThat(levels.get(0)[1]).isNull();
        assertThat(levels.get(1)).containsExactly(2, "PREMIER_IMPAYE", 30);
        assertThat(levels.get(2)).containsExactly(3, "DEUXIEME_IMPAYE", 60);
        assertThat(levels.get(3)).containsExactly(4, "TROISIEME_IMPAYE", 90);

        postDisbursement.detectDelinquencies(reference);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.delinquency_alerts d JOIN dbo.installments i ON i.id=d.installment_id WHERE i.credit_id=?", Integer.class, fixture.creditId())).isEqualTo(3);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.delinquency_alerts WHERE status_code=N'OUVERTE' AND installment_id IN (SELECT id FROM dbo.installments WHERE credit_id=?)", Integer.class, fixture.creditId())).isEqualTo(3);

        Long thirtyDayAlert = jdbc.queryForObject("SELECT d.id FROM dbo.delinquency_alerts d JOIN dbo.installments i ON i.id=d.installment_id WHERE i.credit_id=? AND i.installment_number=2", Long.class, fixture.creditId());
        var action = postDisbursement.addCollectionAction(counselor, true, thirtyDayAlert,
                new CreateCollectionActionRequest("RELANCE", "Relance de test sur un impayé ouvert"));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.collection_actions WHERE id=? AND actor_user_id=?", Integer.class, action.id(), counselor)).isEqualTo(1);
        var regularization = postDisbursement.recordRepayment(responsible, false, fixture.creditReference(),
                new RecordRepaymentRequest("PAY-REG-" + UUID.randomUUID(), new BigDecimal("100.00"),
                        java.util.List.of(new RepaymentAllocationRequest(2, new BigDecimal("100.00"), BigDecimal.ZERO.setScale(2)))));
        assertThat(regularization.allocations()).hasSize(1);
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.delinquency_alerts WHERE id=?", String.class, thirtyDayAlert)).isEqualTo("REGULARISEE");
    }

    @Test
    void settledGuaranteeReleaseRequiresDistinctDecisionAndOnlyDeliveryReleasesTheCollateral() {
        Long responsible = createRoleUser("RESPONSABLE");
        Long administrator = createRoleUser("ADMINISTRATEUR");
        var fixture = createCreditFixture("SOLDE", "SOLDE", new BigDecimal("1000.00"), BigDecimal.ZERO.setScale(2));
        Long collateralId = jdbc.queryForObject("INSERT dbo.collaterals(credit_id,collateral_type,description,status_code) OUTPUT INSERTED.id VALUES(?,N'HYPOTHEQUE',N'Garantie de test',N'ACTIVE')", Long.class, fixture.creditId());

        var request = postDisbursement.requestRelease(responsible, false, new CreateReleaseRequest(collateralId, "Demande de mainlevée de test"));
        assertThat(request.status()).isEqualTo("EN_ATTENTE");
        assertThatThrownBy(() -> postDisbursement.decideRelease(responsible, request.reference(), true, new ReleaseDecisionRequest("Validation")))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("SELF_APPROVAL_FORBIDDEN"));
        var approved = postDisbursement.decideRelease(administrator, request.reference(), true, new ReleaseDecisionRequest("Contrôle distinct"));
        assertThat(approved.status()).isEqualTo("VALIDEE");
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.collaterals WHERE id=?", String.class, collateralId)).isEqualTo("ACTIVE");
        var delivered = postDisbursement.deliverRelease(responsible, request.reference());
        assertThat(delivered.status()).isEqualTo("DELIVREE");
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.collaterals WHERE id=?", String.class, collateralId)).isEqualTo("LIBEREE");
        assertThat(postDisbursement.releaseCertificate(counselor, request.reference(), true).bytes()).startsWith("%PDF-1.4".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE entity_reference=? AND action_code IN (N'RELEASE_REQUESTED',N'RELEASE_APPROVED',N'RELEASE_DELIVERED')", Integer.class, request.reference())).isEqualTo(3);
    }

    @Test
    void guaranteeReleaseRejectsUnsettledCreditAndARefusalLeavesTheCollateralActive() {
        Long responsible = createRoleUser("RESPONSABLE");
        Long administrator = createRoleUser("ADMINISTRATEUR");
        var activeCredit = createCreditFixture("MIS_EN_PLACE", "ACTIF", new BigDecimal("1000.00"), new BigDecimal("1000.00"),
                new InstallmentFixture(1, LocalDate.now().plusDays(5), new BigDecimal("1000.00"), new BigDecimal("10.00")));
        Long activeCollateral = jdbc.queryForObject("INSERT dbo.collaterals(credit_id,collateral_type,description,status_code) OUTPUT INSERTED.id VALUES(?,N'HYPOTHEQUE',N'Garantie active test',N'ACTIVE')", Long.class, activeCredit.creditId());

        assertThatThrownBy(() -> postDisbursement.requestRelease(counselor, true,
                new CreateReleaseRequest(activeCollateral, "Demande avant solde")))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("CREDIT_NOT_SETTLED"));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.release_requests WHERE collateral_id=?", Integer.class, activeCollateral)).isZero();

        var settledCredit = createCreditFixture("SOLDE", "SOLDE", new BigDecimal("1000.00"), BigDecimal.ZERO.setScale(2));
        Long settledCollateral = jdbc.queryForObject("INSERT dbo.collaterals(credit_id,collateral_type,description,status_code) OUTPUT INSERTED.id VALUES(?,N'HYPOTHEQUE',N'Garantie refus test',N'ACTIVE')", Long.class, settledCredit.creditId());
        var request = postDisbursement.requestRelease(counselor, true,
                new CreateReleaseRequest(settledCollateral, "Demande de mainlevée à examiner"));
        var refused = postDisbursement.decideRelease(responsible, request.reference(), false,
                new ReleaseDecisionRequest("Demande refusée après examen"));

        assertThat(refused.status()).isEqualTo("REFUSEE");
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.collaterals WHERE id=?", String.class, settledCollateral)).isEqualTo("ACTIVE");
        assertThatThrownBy(() -> postDisbursement.deliverRelease(administrator, request.reference()))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("RELEASE_NOT_APPROVED"));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE entity_reference=? AND action_code IN (N'RELEASE_REQUESTED',N'RELEASE_REFUSED')", Integer.class, request.reference())).isEqualTo(2);
    }

    @Test
    void topUpSimulationRequestApprovalAndExecutionUseExplicitAllocationsAndSettleOldCreditAtomically() {
        Long responsible = createRoleUser("RESPONSABLE");
        Long administrator = createRoleUser("ADMINISTRATEUR");
        var oldCredit = createCreditFixture("MIS_EN_PLACE", "ACTIF", new BigDecimal("1000.00"), new BigDecimal("1000.00"),
                new InstallmentFixture(1, LocalDate.now().minusDays(10), new BigDecimal("1000.00"), new BigDecimal("10.00")));
        var newApplication = createSignedApplication(new BigDecimal("100000.00"));
        var explicit = java.util.List.of(new RepaymentAllocationRequest(1, new BigDecimal("1000.00"), new BigDecimal("10.00")));

        assertThat(postDisbursement.topUpCreditOptions(counselor, true)).extracting(option -> option.reference()).contains(oldCredit.creditReference());
        assertThat(postDisbursement.eligibleTopUpApplications(counselor, true, oldCredit.creditReference()))
                .extracting(option -> option.reference()).contains(newApplication.reference());
        assertThat(postDisbursement.topUpInstallments(counselor, true, oldCredit.creditReference())).hasSize(1);
        var simulation = postDisbursement.simulateTopUp(counselor, true, oldCredit.creditReference(),
                new TopUpSimulationRequest(oldCredit.creditReference(), new BigDecimal("100000.00"), new BigDecimal("100.00"), new BigDecimal("50.00"), explicit));
        assertThat(simulation.netAmount()).isEqualByComparingTo("98840.00");

        var request = postDisbursement.requestTopUp(responsible, false,
                new CreateTopUpRequest(oldCredit.creditReference(), newApplication.reference(), new BigDecimal("100000.00"),
                        new BigDecimal("100.00"), new BigDecimal("50.00"), explicit));
        assertThat(request.status()).isEqualTo("EN_ATTENTE");
        assertThat(postDisbursement.topUps(responsible, false)).extracting(topUp -> topUp.reference()).contains(request.reference());
        assertThatThrownBy(() -> postDisbursement.decideTopUp(responsible, request.reference(), true, "Auto-validation interdite"))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("SELF_APPROVAL_FORBIDDEN"));
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.top_up_requests WHERE id=?", String.class, request.id())).isEqualTo("EN_ATTENTE");

        assertThat(postDisbursement.decideTopUp(administrator, request.reference(), true, "Validation par un autre acteur").status()).isEqualTo("VALIDEE");
        var newCredit = postDisbursement.executeTopUp(administrator, request.reference());
        assertThat(newCredit.status()).isEqualTo("ACTIF");
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.top_up_requests WHERE id=?", String.class, request.id())).isEqualTo("EXECUTEE");
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.credits WHERE id=?", String.class, oldCredit.creditId())).isEqualTo("SOLDE");
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.installments WHERE credit_id=? AND installment_number=1", String.class, oldCredit.creditId())).isEqualTo("PAYEE");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credits WHERE application_id=?", Integer.class, newApplication.id())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.top_up_settlement_allocations WHERE top_up_request_id=?", Integer.class, request.id())).isEqualTo(1);
        assertThatThrownBy(() -> postDisbursement.executeTopUp(administrator, request.reference()))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("TOP_UP_NOT_APPROVED"));

        var refusalCredit = createCreditFixture("MIS_EN_PLACE", "ACTIF", new BigDecimal("500.00"), new BigDecimal("500.00"),
                new InstallmentFixture(1, LocalDate.now().plusDays(10), new BigDecimal("500.00"), new BigDecimal("5.00")));
        var refusalApplication = createSignedApplication(new BigDecimal("50000.00"));
        var refusalRequest = postDisbursement.requestTopUp(responsible, false,
                new CreateTopUpRequest(refusalCredit.creditReference(), refusalApplication.reference(), new BigDecimal("50000.00"),
                        BigDecimal.ZERO.setScale(2), BigDecimal.ZERO.setScale(2),
                        java.util.List.of(new RepaymentAllocationRequest(1, new BigDecimal("500.00"), new BigDecimal("5.00")))));
        var refused = postDisbursement.decideTopUp(administrator, refusalRequest.reference(), false, "Refus de test motivé");
        assertThat(refused.status()).isEqualTo("REFUSEE");
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.credits WHERE id=?", String.class, refusalCredit.creditId())).isEqualTo("ACTIF");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.repayments WHERE credit_id=?", Integer.class, refusalCredit.creditId())).isZero();
        assertThatThrownBy(() -> postDisbursement.executeTopUp(administrator, refusalRequest.reference()))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("TOP_UP_NOT_APPROVED"));
    }

    @Test
    void insuranceRequiresConfiguredRateAndRecordedConsentBeforeResponsibleActivation() {
        Long administrator = createRoleUser("ADMINISTRATEUR");
        Long responsible = createRoleUser("RESPONSABLE");
        var simulation = createSimulation();
        var draft = dossiers.create(counselor, true, new CreateApplicationRequest(clientId, simulation.id()));
        var requirement = draft.requirements().stream().filter(item -> item.required()).findFirst().orElseThrow();
        draft = dossiers.upload(counselor, true, draft.reference(), draft.version(), requirement.id(),
                new MockMultipartFile("file", "consentement.pdf", "application/pdf", "%PDF-1.7\nconsent\n%%EOF".getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
        UUID consentFileId = jdbc.queryForObject("SELECT TOP (1) file_id FROM dbo.submitted_documents WHERE application_id=? AND removed_at IS NULL ORDER BY id DESC", UUID.class, draft.id());
        jdbc.update("UPDATE dbo.credit_applications SET status_code=N'MIS_EN_PLACE',updated_at=TODATETIMEOFFSET(SYSUTCDATETIME(),'+00:00') WHERE id=?", draft.id());
        var fixture = insertCredit(draft.id(), draft.reference(), "ACTIF", new BigDecimal("120000.00"), new BigDecimal("120000.00"),
                java.util.List.of(new InstallmentFixture(1, LocalDate.now().plusMonths(1), new BigDecimal("120000.00"), new BigDecimal("300.00"))));
        String type = "TEST-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        var rate = postDisbursement.configureInsuranceRate(administrator, type, null,
                new UpdateInsuranceRateRequest("Assurance de test", new BigDecimal("3.000000"), true));
        assertThat(rate.annualPremiumRate()).isEqualByComparingTo("3.000000");
        var updatedRate = postDisbursement.configureInsuranceRate(administrator, type, rate.version(),
                new UpdateInsuranceRateRequest("Assurance de test modifiée", new BigDecimal("3.500000"), true));
        assertThat(updatedRate.annualPremiumRate()).isEqualByComparingTo("3.500000");
        assertThat(updatedRate.version()).isNotEqualTo(rate.version());
        assertThatThrownBy(() -> postDisbursement.proposeInsurance(counselor, true,
                new InsuranceProposalRequest(fixture.creditReference(), "NOT-CONFIGURED", new BigDecimal("120000.00"))))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("INSURANCE_RATE_NOT_CONFIGURED"));
        var proposed = postDisbursement.proposeInsurance(counselor, true,
                new InsuranceProposalRequest(fixture.creditReference(), type, new BigDecimal("120000.00")));
        assertThat(proposed.status()).isEqualTo("PROPOSEE");
        assertThat(proposed.monthlyPremium()).isEqualByComparingTo("350.00");
        var dossierDocument = postDisbursement.insuranceConsentDocuments(counselor, true, proposed.reference());
        assertThat(dossierDocument).isEmpty();
        assertThatThrownBy(() -> postDisbursement.subscribeInsurance(counselor, true, proposed.reference(),
                new InsuranceSubscribeRequest(UUID.randomUUID())))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("INSURANCE_CONSENT_REQUIRED"));
        assertThatThrownBy(() -> postDisbursement.subscribeInsurance(counselor, true, proposed.reference(),
                new InsuranceSubscribeRequest(consentFileId)))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("INSURANCE_CONSENT_REQUIRED"));
        assertThat(jdbc.queryForObject("SELECT status_code FROM dbo.credit_insurances WHERE id=?", String.class, proposed.id())).isEqualTo("PROPOSEE");
        var uploadedConsent = postDisbursement.uploadInsuranceConsent(counselor, true, proposed.reference(),
                new MockMultipartFile("file", "consentement-assurance.pdf", "application/pdf", "%PDF-1.7\\nconsent\\n%%EOF".getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
        assertThat(uploadedConsent.documentType()).isEqualTo("CONSENTEMENT_ASSURANCE");
        var consentOptions = postDisbursement.insuranceConsentDocuments(counselor, true, proposed.reference());
        assertThat(consentOptions).containsExactly(uploadedConsent);
        var subscribed = postDisbursement.subscribeInsurance(counselor, true, proposed.reference(), new InsuranceSubscribeRequest(uploadedConsent.fileId()));
        assertThat(subscribed.status()).isEqualTo("SOUSCRITE");
        assertThat(subscribed.insuredCapital()).isEqualByComparingTo(proposed.insuredCapital());
        assertThat(subscribed.annualPremiumRate()).isEqualByComparingTo(proposed.annualPremiumRate());
        assertThat(subscribed.monthlyPremium()).isEqualByComparingTo(proposed.monthlyPremium());
        assertThatThrownBy(() -> postDisbursement.subscribeInsurance(counselor, true, proposed.reference(), new InsuranceSubscribeRequest(uploadedConsent.fileId())))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("INSURANCE_NOT_PROPOSED"));
        assertThat(postDisbursement.activateInsurance(responsible, proposed.reference()).status()).isEqualTo("ACTIVE");
        assertThat(postDisbursement.cancelInsurance(responsible, proposed.reference(), new ma.credit360.modules.credit.api.dto.InsuranceCancelRequest("Fin de couverture demandée" )).status()).isEqualTo("RESILIEE");
        var deletion = postDisbursement.deleteInsuranceRate(administrator, type, updatedRate.version());
        assertThat(deletion.deleted()).isFalse();
        assertThat(deletion.deactivationSuggested()).isTrue();
        assertThat(deletion.message()).contains("utilisé par au moins une assurance");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_insurance_rate_catalog WHERE insurance_type=?", Integer.class, type)).isEqualTo(1);
        var disabledRate = postDisbursement.configureInsuranceRate(administrator, type, updatedRate.version(),
                new UpdateInsuranceRateRequest("Assurance de test modifiée", new BigDecimal("3.500000"), false));
        assertThat(disabledRate.active()).isFalse();
        var reactivatedRate = postDisbursement.configureInsuranceRate(administrator, type, disabledRate.version(),
                new UpdateInsuranceRateRequest("Assurance de test modifiée", new BigDecimal("3.500000"), true));
        assertThat(reactivatedRate.active()).isTrue();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_insurances WHERE insurance_type=?", Integer.class, type)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_insurance_rate_history WHERE insurance_type=?", Integer.class, type)).isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE entity_type=N'INSURANCE_RATE' AND entity_reference=? AND action_code IN (N'INSURANCE_RATE_CREATED',N'INSURANCE_RATE_UPDATED',N'INSURANCE_RATE_DELETE_BLOCKED',N'INSURANCE_RATE_DEACTIVATED',N'INSURANCE_RATE_REACTIVATED')", Integer.class, type)).isEqualTo(5);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE entity_type=N'CREDIT_INSURANCE' AND entity_reference=?", Integer.class, proposed.reference())).isEqualTo(5);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE entity_type=N'CREDIT_INSURANCE' AND entity_reference=? AND action_code=N'INSURANCE_CONSENT_UPLOADED'", Integer.class, proposed.reference())).isEqualTo(1);
    }

    @Test
    void unusedInsuranceRateCanBeDeletedWhileImmutableHistoryAndDeletionAuditRemain() {
        Long administrator = createRoleUser("ADMINISTRATEUR");
        String type = "UNUSED-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        var rate = postDisbursement.configureInsuranceRate(administrator, type, null,
                new UpdateInsuranceRateRequest("Taux jamais utilisé", new BigDecimal("2.250000"), true));

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_insurances WHERE insurance_type=?", Integer.class, type)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_insurance_rate_history WHERE insurance_type=?", Integer.class, type)).isEqualTo(1);

        var deleted = postDisbursement.deleteInsuranceRate(administrator, type, rate.version());

        assertThat(deleted.deleted()).isTrue();
        assertThat(deleted.deactivationSuggested()).isFalse();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_insurance_rate_catalog WHERE insurance_type=?", Integer.class, type)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_insurance_rate_history WHERE insurance_type=?", Integer.class, type)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.audit_logs WHERE entity_type=N'INSURANCE_RATE' AND entity_reference=? AND action_code IN (N'INSURANCE_RATE_CREATED',N'INSURANCE_RATE_DELETED')", Integer.class, type)).isEqualTo(2);
    }

    @Test
    void ineligibleAnalysisCanBeRefusedButCannotBeValidated() {
        Long analyst = createAnalyst();
        var submitted = submitCompleteDraft(new BigDecimal("100000.00"), 36,
                new BigDecimal("10000.00"), new BigDecimal("9000.00"));
        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        var analyzed = dossiers.saveAnalysis(analyst, false, submitted.reference(), assigned.version(), new AnalysisRequest(null));
        assertThat(analyzed.analyses().getFirst().eligible()).isFalse();
        var pending = dossiers.completeAnalysis(analyst, false, submitted.reference(), analyzed.version());
        assertThatThrownBy(() -> dossiers.decide(analyst, pending.reference(), pending.version(), "VALIDATION",
                new DecisionRequest(new BigDecimal("100000.00"), 36, new BigDecimal("5.500000"), null)))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("ANALYSIS_INELIGIBLE"));
        var refused = dossiers.decide(analyst, pending.reference(), pending.version(), "REFUS",
                new DecisionRequest(null, null, null, "Capacité de remboursement insuffisante"));
        assertThat(refused.status()).isEqualTo("REFUSE");
    }

    @Test
    void creatorCannotValidateTheirOwnApplicationEvenWithResponsibleAuthorization() {
        Long responsible = createRoleUser("RESPONSABLE"); Long analyst = createAnalyst();
        var submitted = submitCompleteDraft(responsible, new BigDecimal("100000.00"), 36,
                new BigDecimal("10000.00"), new BigDecimal("500.00"));
        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        var analyzed = dossiers.saveAnalysis(analyst, false, submitted.reference(), assigned.version(), new AnalysisRequest(null));
        var pending = dossiers.completeAnalysis(analyst, false, submitted.reference(), analyzed.version());
        assertThatThrownBy(() -> dossiers.decide(responsible, pending.reference(), pending.version(), "VALIDATION",
                new DecisionRequest(new BigDecimal("100000.00"), 36, new BigDecimal("5.500000"), null)))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getCode()).isEqualTo("SELF_APPROVAL_FORBIDDEN"));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM dbo.application_decisions WHERE application_id=?", Integer.class, submitted.id())).isZero();
    }

    @Test
    void notificationsAreRecipientScopedAndMarkReadIsIdempotent() {
        Long otherUser = createRoleUser("ANALYSTE");
        var own = notifications.saveAndFlush(new WorkflowNotificationEntity(counselor, null,
                "Notification de test", "Message de test", "TEST", java.time.OffsetDateTime.now(java.time.ZoneOffset.UTC)));
        var other = notifications.saveAndFlush(new WorkflowNotificationEntity(otherUser, null,
                "Notification privée", "Message privé", "TEST", java.time.OffsetDateTime.now(java.time.ZoneOffset.UTC)));

        var listed = notificationService.list(counselor, 0, 20);
        assertThat(listed.getContent()).extracting("id").contains(own.getId()).doesNotContain(other.getId());
        var readOnce = notificationService.markRead(counselor, own.getId());
        var readAgain = notificationService.markRead(counselor, own.getId());
        assertThat(readOnce.read()).isTrue();
        assertThat(readAgain.readAt()).isEqualTo(readOnce.readAt());
        assertThatThrownBy(() -> notificationService.markRead(counselor, other.getId()))
                .isInstanceOfSatisfying(DossierException.class, ex -> assertThat(ex.getStatus().value()).isEqualTo(403));
    }

    @Test
    void notificationApiRequiresEffectivePermissionsAndRejectsAnotherRecipientsNotification() throws Exception {
        Long otherUser = createRoleUser("ANALYSTE");
        var own = notifications.saveAndFlush(new WorkflowNotificationEntity(counselor, null,
                "Notification API", "Contenu destiné au conseiller", "TEST", java.time.OffsetDateTime.now(java.time.ZoneOffset.UTC)));
        var other = notifications.saveAndFlush(new WorkflowNotificationEntity(otherUser, null,
                "Notification privée API", "Contenu privé", "TEST", java.time.OffsetDateTime.now(java.time.ZoneOffset.UTC)));

        mockMvc.perform(get("/api/v1/notifications").with(jwt().jwt(t -> t.subject(counselor.toString()))
                        .authorities(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_CONSEILLER"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/notifications").with(jwt().jwt(t -> t.subject(counselor.toString()))
                        .authorities(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_CONSEILLER"),
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("UC-058"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].title").value("Notification API"));
        mockMvc.perform(patch("/api/v1/notifications/" + own.getId() + "/lue").with(csrf())
                        .with(jwt().jwt(t -> t.subject(counselor.toString())).authorities(
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_CONSEILLER"),
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("UC-059"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.read").value(true));
        mockMvc.perform(patch("/api/v1/notifications/" + other.getId() + "/lue").with(csrf())
                        .with(jwt().jwt(t -> t.subject(counselor.toString())).authorities(
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_CONSEILLER"),
                                new org.springframework.security.core.authority.SimpleGrantedAuthority("UC-059"))))
                .andExpect(status().isForbidden());
    }

    private ma.credit360.modules.simulation.api.dto.CreditSimulationDto createSimulation() {
        return createSimulation(counselor, new BigDecimal("100000.00"), 36,
                new BigDecimal("10000.00"), new BigDecimal("500.00"));
    }

    private ma.credit360.modules.simulation.api.dto.CreditSimulationDto createSimulation(BigDecimal amount, int duration,
            BigDecimal income, BigDecimal charges) {
        return createSimulation(counselor, amount, duration, income, charges);
    }

    private ma.credit360.modules.simulation.api.dto.CreditSimulationDto createSimulation(Long actor, BigDecimal amount,
            int duration, BigDecimal income, BigDecimal charges) {
        return simulations.create(actor, actor.equals(counselor), clientId,
                new CreateSimulationRequest("DEMO_AUTO", clientId, amount, duration, income, charges));
    }

    private Long createAnalyst() {
        RoleEntity role = roles.findById("ANALYSTE").orElseThrow();
        return users.saveAndFlush(new UserEntity("analysis-" + UUID.randomUUID() + "@example.test",
                "Analyste de test", "integration-only-hash", role)).getId();
    }

    private ma.credit360.modules.dossier.api.dto.ApplicationDto submitCompleteDraft() {
        return submitCompleteDraft(counselor, new BigDecimal("100000.00"), 36,
                new BigDecimal("10000.00"), new BigDecimal("500.00"));
    }

    private ma.credit360.modules.dossier.api.dto.ApplicationDto submitCompleteDraft(BigDecimal amount, int duration,
            BigDecimal income, BigDecimal charges) {
        return submitCompleteDraft(counselor, amount, duration, income, charges);
    }

    private ma.credit360.modules.dossier.api.dto.ApplicationDto submitCompleteDraft(Long actor, BigDecimal amount,
            int duration, BigDecimal income, BigDecimal charges) {
        return submitCompleteDraft(actor,amount,duration,income,charges,java.util.List.of());
    }

    private ma.credit360.modules.dossier.api.dto.ApplicationDto submitCompleteDraft(Long actor, BigDecimal amount,
            int duration, BigDecimal income, BigDecimal charges,
            java.util.List<CreateApplicationRequest.ProposedGuarantee> guarantees) {
        boolean advisorScope = actor.equals(counselor);
        var draft = dossiers.create(actor, advisorScope,
                new CreateApplicationRequest(clientId, createSimulation(actor, amount, duration, income, charges).id(),guarantees));
        for (var requirement : draft.requirements().stream().filter(item -> item.required()).toList()) {
            byte[] content = ("%PDF-1.7\n" + requirement.label() + "\n%%EOF").getBytes(java.nio.charset.StandardCharsets.US_ASCII);
            draft = dossiers.upload(actor, advisorScope, draft.reference(), draft.version(), requirement.id(),
                    new MockMultipartFile("file", "fixture.pdf", "application/pdf", content));
        }
        return dossiers.submit(actor, advisorScope, draft.reference(), draft.version());
    }

    private Long createRoleUser(String roleCode) {
        RoleEntity role = roles.findById(roleCode).orElseThrow();
        return users.saveAndFlush(new UserEntity("analysis-" + UUID.randomUUID() + "@example.test",
                roleCode + " test", "integration-only-hash", role)).getId();
    }

    private CreditFixture createCreditFixture(String applicationStatus, String creditStatus, BigDecimal principal,
            BigDecimal outstanding, InstallmentFixture... installments) {
        var draft = dossiers.create(counselor, true, new CreateApplicationRequest(clientId, createSimulation().id()));
        jdbc.update("UPDATE dbo.credit_applications SET status_code=?,updated_at=TODATETIMEOFFSET(SYSUTCDATETIME(),'+00:00') WHERE id=?",
                applicationStatus, draft.id());
        return insertCredit(draft.id(), draft.reference(), creditStatus, principal, outstanding, java.util.List.of(installments));
    }

    private CreditFixture insertCredit(Long applicationId, String applicationReference, String creditStatus,
            BigDecimal principal, BigDecimal outstanding, java.util.List<InstallmentFixture> installments) {
        String reference = "CRD-IT-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase();
        Long id = jdbc.queryForObject("INSERT dbo.credits(reference,application_id,principal_amount,annual_rate,duration_months,monthly_payment,outstanding_principal,currency_code,disbursed_on,status_code) "
                        + "OUTPUT INSERTED.id VALUES(?,?,?,?,?,?,?,'MAD',?,?)", Long.class,
                reference, applicationId, principal, new BigDecimal("5.500000"), Math.max(1, installments.size()), principal,
                outstanding, LocalDate.now().minusMonths(1), creditStatus);
        for (InstallmentFixture installment : installments) {
            jdbc.update("INSERT dbo.installments(credit_id,installment_number,due_date,principal_due,interest_due,status_code) VALUES(?,?,?,?,?,N'A_PAYER')",
                    id, installment.number(), installment.dueDate(), installment.principal(), installment.interest());
        }
        return new CreditFixture(id, applicationId, applicationReference, reference);
    }

    private SignedApplicationFixture createSignedApplication(BigDecimal amount) {
        Long analyst = createAnalyst();
        Long responsible = createRoleUser("RESPONSABLE");
        var submitted = submitCompleteDraft(amount, 36, new BigDecimal("10000.00"), new BigDecimal("500.00"));
        var assigned = dossiers.takeCharge(analyst, submitted.reference(), submitted.version());
        var analyzed = dossiers.saveAnalysis(analyst, false, submitted.reference(), assigned.version(), new AnalysisRequest(null));
        var pending = dossiers.completeAnalysis(analyst, false, submitted.reference(), analyzed.version());
        var accepted = dossiers.decide(analyst, pending.reference(), pending.version(), "VALIDATION",
                new DecisionRequest(amount, 36, new BigDecimal("5.500000"), null));
        creditLifecycle.generateContract(counselor, true, accepted.reference());
        var clientChallenge = creditLifecycle.issueChallenge(counselor, true, accepted.reference(), "CLIENT", true);
        var counselorChallenge = creditLifecycle.issueChallenge(counselor, true, accepted.reference(), "CONSEILLER", true);
        var responsibleChallenge = creditLifecycle.issueChallenge(responsible, false, accepted.reference(), "RESPONSABLE", true);
        assertThat(creditLifecycle.confirm(null, clientChallenge.challengeId(), demoOtpMailbox.consume(clientChallenge.challengeId()), true).confirmed()).isTrue();
        assertThat(creditLifecycle.confirm(counselor, counselorChallenge.challengeId(), demoOtpMailbox.consume(counselorChallenge.challengeId()), false).confirmed()).isTrue();
        assertThat(creditLifecycle.confirm(responsible, responsibleChallenge.challengeId(), demoOtpMailbox.consume(responsibleChallenge.challengeId()), false).allSigned()).isTrue();
        return new SignedApplicationFixture(accepted.id(), accepted.reference());
    }

    private record InstallmentFixture(int number, LocalDate dueDate, BigDecimal principal, BigDecimal interest) { }
    private record CreditFixture(long creditId, long applicationId, String applicationReference, String creditReference) { }
    private record SignedApplicationFixture(long id, String reference) { }
}
