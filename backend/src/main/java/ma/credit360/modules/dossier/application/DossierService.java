package ma.credit360.modules.dossier.application;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import ma.credit360.modules.admin.infrastructure.persistence.entity.CreditProductEntity;
import ma.credit360.modules.admin.infrastructure.persistence.entity.RequiredDocumentEntity;
import ma.credit360.modules.admin.infrastructure.persistence.repository.CreditProductRepository;
import ma.credit360.modules.admin.infrastructure.persistence.repository.RequiredDocumentRepository;
import ma.credit360.modules.admin.infrastructure.persistence.repository.FinancialAuthorizationRepository;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.auth.application.EffectivePermissionService;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.client.api.dto.ClientDto;
import ma.credit360.modules.client.application.ClientService;
import ma.credit360.modules.dossier.api.dto.AdvisorDashboardDto;
import ma.credit360.modules.dossier.api.dto.AnalysisDashboardDto;
import ma.credit360.modules.dossier.api.dto.AnalysisDto;
import ma.credit360.modules.dossier.api.dto.AnalysisRequest;
import ma.credit360.modules.dossier.api.dto.ApplicationDocumentDto;
import ma.credit360.modules.dossier.api.dto.ApplicationDto;
import ma.credit360.modules.dossier.api.dto.ApplicationRequirementDto;
import ma.credit360.modules.dossier.api.dto.ApplicationSummaryDto;
import ma.credit360.modules.dossier.api.dto.ApplicationStatusEventDto;
import ma.credit360.modules.dossier.api.dto.ComplementDto;
import ma.credit360.modules.dossier.api.dto.ComplementRequest;
import ma.credit360.modules.dossier.api.dto.ComplementResponseRequest;
import ma.credit360.modules.dossier.api.dto.CreateApplicationRequest;
import ma.credit360.modules.dossier.api.dto.DecisionDto;
import ma.credit360.modules.dossier.api.dto.DecisionAuthorizationDto;
import ma.credit360.modules.dossier.api.dto.DecisionRequest;
import ma.credit360.modules.dossier.api.dto.UpdateApplicationRequest;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.ApplicationRequirementEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.ApplicationAnalysisEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.ApplicationComplementEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.ApplicationDecisionEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.ApplicationStatusHistoryEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.ComplementRequirementEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.CreditApplicationEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.StoredFileEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.SubmittedDocumentEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.WorkflowNotificationEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.ApplicationRequirementRepository;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.ApplicationAnalysisRepository;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.ApplicationComplementRepository;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.ApplicationDecisionRepository;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.ApplicationStatusHistoryRepository;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.ComplementRequirementRepository;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.CreditApplicationRepository;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.StoredFileRepository;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.SubmittedDocumentRepository;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.WorkflowNotificationRepository;
import ma.credit360.modules.simulation.infrastructure.persistence.entity.CreditSimulationEntity;
import ma.credit360.modules.simulation.infrastructure.persistence.repository.CreditSimulationRepository;
import ma.credit360.modules.simulation.application.CreditSimulationService;
import ma.credit360.modules.credit.application.GuaranteeService;
import ma.credit360.modules.admin.infrastructure.persistence.entity.FinancialAuthorizationEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class DossierService {
    public record Download(String originalName, String mediaType, byte[] content) { }
    private final CreditApplicationRepository applications;
    private final ApplicationRequirementRepository requirements;
    private final ApplicationStatusHistoryRepository statusHistory;
    private final ApplicationAnalysisRepository analyses;
    private final ApplicationComplementRepository complements;
    private final ComplementRequirementRepository complementRequirements;
    private final ApplicationDecisionRepository decisions;
    private final SubmittedDocumentRepository submittedDocuments;
    private final StoredFileRepository files;
    private final WorkflowNotificationRepository notifications;
    private final RequiredDocumentRepository documentCatalog;
    private final CreditProductRepository products;
    private final FinancialAuthorizationRepository authorizations;
    private final CreditSimulationRepository simulations;
    private final CreditSimulationService simulationService;
    private final ClientService clients;
    private final UserRepository users;
    private final EffectivePermissionService permissions;
    private final AuditService audit;
    private final UploadContentValidator uploadValidator;
    private final PrivateFileStorage storage;
    private final GuaranteeService guarantees;

    public DossierService(CreditApplicationRepository applications, ApplicationRequirementRepository requirements,
            ApplicationStatusHistoryRepository statusHistory, ApplicationAnalysisRepository analyses,
            ApplicationComplementRepository complements, ComplementRequirementRepository complementRequirements,
            ApplicationDecisionRepository decisions, SubmittedDocumentRepository submittedDocuments,
            StoredFileRepository files, WorkflowNotificationRepository notifications,
            RequiredDocumentRepository documentCatalog, CreditProductRepository products,
            FinancialAuthorizationRepository authorizations,
            CreditSimulationRepository simulations, CreditSimulationService simulationService,
            ClientService clients, UserRepository users,
            EffectivePermissionService permissions, AuditService audit, UploadContentValidator uploadValidator,
            PrivateFileStorage storage, GuaranteeService guarantees) {
        this.applications = applications; this.requirements = requirements; this.statusHistory = statusHistory;
        this.analyses = analyses; this.complements = complements; this.complementRequirements = complementRequirements;
        this.decisions = decisions;
        this.submittedDocuments = submittedDocuments; this.files = files; this.notifications = notifications;
        this.documentCatalog = documentCatalog; this.products = products; this.simulations = simulations;
        this.authorizations = authorizations;
        this.simulationService = simulationService;
        this.clients = clients; this.users = users; this.permissions = permissions; this.audit = audit;
        this.uploadValidator = uploadValidator; this.storage = storage;
        this.guarantees = guarantees;
    }

    @Transactional
    public ApplicationDto create(Long actorId, boolean advisorScope, CreateApplicationRequest request) {
        ClientDto client = clients.get(actorId, advisorScope, request.clientId());
        CreditSimulationEntity simulation = simulations.lockByIdAndUserId(request.simulationId(), actorId)
                .orElseThrow(() -> notFound("SIMULATION_NOT_FOUND", "Simulation compatible introuvable."));
        String productCode = simulation.getProductCode().trim().toUpperCase(Locale.ROOT);
        CreditProductEntity product = products.lockByCode(productCode)
                .filter(CreditProductEntity::isActive)
                .orElseThrow(() -> conflict("CREDIT_PRODUCT_INACTIVE", "Le produit de cette simulation n'est plus actif."));
        if (simulation.getApplicationId() != null || !request.clientId().equals(simulation.getClientId())
                || !productCode.equals(product.getProductCode())
                || simulation.getAnnualRate().compareTo(product.getAnnualRate()) != 0
                || simulation.getPrincipalAmount().compareTo(product.getMinAmount()) < 0
                || simulation.getPrincipalAmount().compareTo(product.getMaxAmount()) > 0
                || simulation.getDurationMonths() < product.getMinDurationMonths()
                || simulation.getDurationMonths() > product.getMaxDurationMonths()) {
            throw conflict("SIMULATION_INCOMPATIBLE", "La simulation ne correspond plus au client et au produit actif sélectionnés.");
        }
        OffsetDateTime now = now();
        CreditApplicationEntity application = applications.saveAndFlush(new CreditApplicationEntity(
                "D-" + UUID.randomUUID().toString().replace("-", ""), client.id(), product.getProductCode(), actorId,
                simulation.getPrincipalAmount(), simulation.getDurationMonths(), simulation.getMonthlyIncome(),
                simulation.getMonthlyCharges(), product.getLabel(), product.getFamilyCode(), product.getAnnualRate(),
                product.getMinAmount(), product.getMaxAmount(), product.getMinDurationMonths(),
                product.getMaxDurationMonths(), product.getVersion(), now));
        application.assignReference(String.format("D-%d-%06d", now.getYear(), application.getId()));
        applications.saveAndFlush(application);
        if (!request.guarantees().isEmpty()) guarantees.proposeAtCreation(actorId, application.getId(), request.guarantees());
        List<ApplicationRequirementEntity> snapshots = documentCatalog
                .findByProductCodeAndActiveTrueOrderByDisplayOrderAscIdAsc(productCode).stream()
                .map(doc -> new ApplicationRequirementEntity(application.getId(), productCode, doc.getId(),
                        doc.getLabel(), doc.isRequired(), now)).toList();
        requirements.saveAll(snapshots);
        requirements.flush();
        simulation.attachToApplication(application.getId());
        simulations.saveAndFlush(simulation);
        statusHistory.save(new ApplicationStatusHistoryEntity(application.getId(), actorId, null,
                application.getStatusCode(), "DRAFT_CREATED", now));
        audit.recordAdministrative(actorId, "APPLICATION_DRAFT_CREATED", "CREDIT_APPLICATION",
                application.getReference(), "{}");
        return detail(application, actorId, advisorScope);
    }

    @Transactional(readOnly = true)
    public Page<ApplicationSummaryDto> list(Long actorId, boolean advisorScope, String query, String status, int page, int size) {
        String pattern = query == null || query.isBlank() ? null : "%" + escapeLike(query.trim().toLowerCase(Locale.ROOT)) + "%";
        String filterStatus = status == null || status.isBlank() ? null : status.trim().toUpperCase(Locale.ROOT);
        return applications.search(actorId, advisorScope, filterStatus, pattern,
                PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100)))
                .map(row -> new ApplicationSummaryDto(row.getId(), row.getReference(), row.getClientId(),
                        row.getClientName(), row.getProductCode(), row.getProductLabel(), row.getStatusCode(),
                        row.getRequestedAmount(), row.getDurationMonths(), toOffsetDateTime(row.getCreatedAt()),
                        toOffsetDateTime(row.getUpdatedAt())));
    }

    @Transactional(readOnly = true)
    public ApplicationDto get(Long actorId, boolean advisorScope, String reference) {
        return detail(accessible(reference, actorId, advisorScope), actorId, advisorScope);
    }

    @Transactional
    public ApplicationDto update(Long actorId, boolean advisorScope, String reference, String expectedVersion,
            UpdateApplicationRequest request) {
        CreditApplicationEntity application = lock(reference, actorId, advisorScope);
        assertVersion(application, expectedVersion);
        requireEditable(application);
        validateFinancials(application, request.requestedAmount(), request.durationMonths(),
                request.monthlyIncome(), request.monthlyCharges());
        boolean financialsChanged = application.getRequestedAmount().compareTo(request.requestedAmount()) != 0
                || application.getDurationMonths() != request.durationMonths()
                || application.getMonthlyIncome().compareTo(request.monthlyIncome()) != 0
                || application.getMonthlyCharges().compareTo(request.monthlyCharges()) != 0;
        application.updateFinancials(request.requestedAmount(), request.durationMonths(),
                request.monthlyIncome(), request.monthlyCharges(), now());
        applications.saveAndFlush(application);
        if (financialsChanged) {
            simulationService.recalculateForDraft(actorId, application.getId(), application.getClientId(),
                    application.getProductCode(), application.getProductLabelSnapshot(), application.getAnnualRateSnapshot(),
                    request.requestedAmount(), request.durationMonths(), request.monthlyIncome(), request.monthlyCharges());
        }
        audit.recordAdministrative(actorId, "APPLICATION_DRAFT_UPDATED", "CREDIT_APPLICATION",
                reference, "{}");
        return detail(application, actorId, advisorScope);
    }

    @Transactional
    public ApplicationDto upload(Long actorId, boolean advisorScope, String reference, String expectedVersion,
            Long requirementId, MultipartFile multipart) {
        CreditApplicationEntity application = lock(reference, actorId, advisorScope);
        assertVersion(application, expectedVersion);
        requireEditable(application);
        ApplicationRequirementEntity requirement = requirements.findById(requirementId)
                .filter(item -> item.getApplicationId().equals(application.getId()))
                .orElseThrow(() -> notFound("APPLICATION_REQUIREMENT_NOT_FOUND", "La pièce demandée ne fait pas partie de ce dossier."));
        if (multipart == null || multipart.isEmpty()) {
            throw new DossierException(HttpStatus.BAD_REQUEST, "EMPTY_FILE", "Le fichier ne peut pas être vide.");
        }
        if (multipart.getSize() > UploadContentValidator.MAX_BYTES) {
            throw new DossierException(HttpStatus.PAYLOAD_TOO_LARGE, "FILE_TOO_LARGE_OR_EMPTY", "Le fichier doit être non vide et ne pas dépasser 5 Mio.");
        }
        VerifiedUpload verified;
        try { verified = uploadValidator.validate(multipart.getOriginalFilename(), multipart.getBytes()); }
        catch (java.io.IOException ex) { throw new DossierException(HttpStatus.BAD_REQUEST, "FILE_READ_FAILED", "Le fichier n'a pas pu être lu."); }
        if (submittedDocuments.findByApplicationIdOrderByUploadedAtDesc(application.getId()).stream()
                .anyMatch(doc -> requirementId.equals(doc.getRequirementId()) && doc.getRemovedAt() == null)) {
            throw conflict("DOCUMENT_ALREADY_PRESENT", "Une pièce active existe déjà pour cette exigence. Retirez-la avant de la remplacer.");
        }
        PrivateFileStorage.StoredContent stored = storage.store(verified);
        files.saveAndFlush(stored.metadata());
        OffsetDateTime at = now();
        submittedDocuments.saveAndFlush(new SubmittedDocumentEntity(application.getId(), requirement.getId(),
                stored.metadata().getId(), actorId, at));
        application.touch(at);
        applications.saveAndFlush(application);
        audit.recordAdministrative(actorId, "APPLICATION_DOCUMENT_UPLOADED", "CREDIT_APPLICATION", reference,
                "{\"requirementId\":" + requirementId + "}");
        return detail(application, actorId, advisorScope);
    }

    @Transactional
    public ApplicationDto removeDocument(Long actorId, boolean advisorScope, String reference,
            String expectedVersion, Long documentId) {
        CreditApplicationEntity application = lock(reference, actorId, advisorScope);
        assertVersion(application, expectedVersion);
        requireEditable(application);
        SubmittedDocumentEntity document = submittedDocuments.findByIdAndApplicationIdAndRemovedAtIsNull(documentId, application.getId())
                .orElseThrow(() -> notFound("APPLICATION_DOCUMENT_NOT_FOUND", "La pièce est introuvable dans ce dossier."));
        OffsetDateTime at = now();
        document.remove(at);
        application.touch(at);
        submittedDocuments.saveAndFlush(document);
        applications.saveAndFlush(application);
        audit.recordAdministrative(actorId, "APPLICATION_DOCUMENT_REMOVED", "CREDIT_APPLICATION", reference, "{}");
        return detail(application, actorId, advisorScope);
    }

    @Transactional(readOnly = true)
    public Download download(Long actorId, boolean advisorScope, String reference, Long documentId) {
        CreditApplicationEntity application = accessible(reference, actorId, advisorScope);
        SubmittedDocumentEntity document = submittedDocuments.findByIdAndApplicationIdAndRemovedAtIsNull(documentId, application.getId())
                .orElseThrow(() -> notFound("APPLICATION_DOCUMENT_NOT_FOUND", "La pièce est introuvable dans ce dossier."));
        StoredFileEntity file = files.findById(document.getFileId())
                .filter(item -> "READY".equals(item.getScanStatus()))
                .orElseThrow(() -> notFound("APPLICATION_DOCUMENT_NOT_FOUND", "La pièce est introuvable dans ce dossier."));
        return new Download(file.getOriginalName(), file.getMediaType(), storage.read(file));
    }

    @Transactional
    public ApplicationDto submit(Long actorId, boolean advisorScope, String reference, String expectedVersion) {
        CreditApplicationEntity application = lock(reference, actorId, advisorScope);
        assertVersion(application, expectedVersion);
        if (!"A_COMPLETER".equals(application.getStatusCode())) {
            throw conflict("APPLICATION_NOT_SUBMITTABLE", "Seul un brouillon à compléter peut être soumis à l'analyse.");
        }
        List<Long> missing = requirements.missingRequiredIds(application.getId());
        if (!missing.isEmpty()) throw conflict("APPLICATION_INCOMPLETE", "Le dossier ne peut pas être soumis : des pièces obligatoires manquent.");
        OffsetDateTime at = now();
        application.submit(at);
        applications.saveAndFlush(application);
        statusHistory.save(new ApplicationStatusHistoryEntity(application.getId(), actorId,
                "A_COMPLETER", "EN_ANALYSE", "APPLICATION_SUBMITTED", at));
        notifyAnalysts(application, at);
        audit.recordAdministrative(actorId, "APPLICATION_SUBMITTED", "CREDIT_APPLICATION", reference, "{}");
        return detail(application, actorId, advisorScope);
    }

    /**
     * Cancels a draft application (UC-019) when in A_COMPLETER status and a reason is provided.
     */
    @Transactional
    public ApplicationDto cancel(Long actorId, boolean advisorScope, String reference, String expectedVersion, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new DossierException(HttpStatus.BAD_REQUEST, "REASON_REQUIRED", "Le motif d'annulation est obligatoire.");
        }
        CreditApplicationEntity application = lock(reference, actorId, advisorScope);
        assertVersion(application, expectedVersion);
        if (!"A_COMPLETER".equals(application.getStatusCode())) {
            throw conflict("APPLICATION_NOT_CANCELLABLE", "Seul un brouillon à compléter peut être annulé.");
        }
        OffsetDateTime at = now();
        application.cancel(at);
        applications.saveAndFlush(application);
        statusHistory.save(new ApplicationStatusHistoryEntity(application.getId(), actorId,
                "A_COMPLETER", "ANNULE", "APPLICATION_CANCELLED", at));
        audit.recordAdministrative(actorId, "APPLICATION_CANCELLED", "CREDIT_APPLICATION", reference, "{}");
        return detail(application, actorId, advisorScope);
    }

    @Transactional(readOnly = true)
    public AdvisorDashboardDto advisorDashboard(Long actorId) {
        long clientCount = clients.countAccessible(actorId, true);
        Map<String, Long> byStatus = new LinkedHashMap<>();
        applications.countsByStatus(actorId).forEach(row -> byStatus.put(row.getStatusCode(), row.getTotal()));
        List<ApplicationSummaryDto> recent = applications.recent(actorId, true, PageRequest.of(0, 5)).stream()
                .map(app -> {
                    ClientDto client = clients.get(actorId, true, app.getClientId());
                    return new ApplicationSummaryDto(app.getId(), app.getReference(), app.getClientId(),
                            client.firstName() + " " + client.lastName(), app.getProductCode(), app.getProductLabelSnapshot(),
                            app.getStatusCode(), app.getRequestedAmount(), app.getDurationMonths(), app.getCreatedAt(), app.getUpdatedAt());
                }).toList();
        return new AdvisorDashboardDto(clientCount, applications.countByCreatedByUserId(actorId), byStatus, recent);
    }

    @Transactional(readOnly = true)
    public AnalysisDashboardDto analysisDashboard(Long actorId) {
        return analysisDashboard(actorId, false);
    }

    @Transactional(readOnly = true)
    public AnalysisDashboardDto analysisDashboard(Long actorId, boolean supervisor) {
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (String status : List.of("EN_ANALYSE", "EN_COURS", "COMPLEMENT_REQUIS", "EN_ATTENTE_DECISION", "ACCEPTE", "REFUSE", "SIGNE", "MIS_EN_PLACE", "SOLDE")) {
            byStatus.put(status, applications.countByStatusCode(status));
        }
        return new AnalysisDashboardDto(applications.countByStatusCodeAndAssignedAnalystUserIdIsNull("EN_ANALYSE"),
                supervisor
                        ? applications.countByAssignedAnalystUserIdIsNotNullAndStatusCodeIn(List.of("EN_COURS", "COMPLEMENT_REQUIS", "EN_ATTENTE_DECISION"))
                        : applications.countByAssignedAnalystUserIdAndStatusCodeIn(actorId, List.of("EN_COURS", "COMPLEMENT_REQUIS", "EN_ATTENTE_DECISION")),
                applications.countByStatusCode("COMPLEMENT_REQUIS"), byStatus);
    }

    @Transactional(readOnly = true)
    public Map<String, Long> applicationStatusSummary(Long actorId, boolean advisorScope) {
        Map<String, Long> byStatus = new LinkedHashMap<>();
        var rows = advisorScope ? applications.countsByStatus(actorId) : applications.countsByStatusAll();
        rows.forEach(row -> byStatus.put(row.getStatusCode(), row.getTotal()));
        return byStatus;
    }

    @Transactional(readOnly = true)
    public Page<ApplicationSummaryDto> analysisQueue(Long actorId, String query, String status,
            int page, int size, boolean assignedOnly, boolean unassignedOnly) {
        String pattern = query == null || query.isBlank() ? null : "%" + escapeLike(query.trim().toLowerCase(Locale.ROOT)) + "%";
        String filterStatus = status == null || status.isBlank() ? null : status.trim().toUpperCase(Locale.ROOT);
        if (unassignedOnly && filterStatus != null && !"EN_ANALYSE".equals(filterStatus)) {
            throw new DossierException(HttpStatus.BAD_REQUEST, "INVALID_ANALYSIS_QUEUE_STATUS", "La file à traiter ne contient que les dossiers EN_ANALYSE non affectés.");
        }
        return applications.searchAnalysis(actorId, assignedOnly, unassignedOnly, filterStatus, pattern,
                PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100)))
                .map(row -> new ApplicationSummaryDto(row.getId(), row.getReference(), row.getClientId(), row.getClientName(),
                        row.getProductCode(), row.getProductLabel(), row.getStatusCode(), row.getRequestedAmount(),
                        row.getDurationMonths(), toOffsetDateTime(row.getCreatedAt()), toOffsetDateTime(row.getUpdatedAt())));
    }

    @Transactional
    public ApplicationDto takeCharge(Long actorId, String reference, String expectedVersion) {
        CreditApplicationEntity application = lock(reference, actorId, false);
        assertVersion(application, expectedVersion);
        if (!"EN_ANALYSE".equals(application.getStatusCode()) || application.getAssignedAnalystUserId() != null) {
            throw conflict("APPLICATION_ALREADY_ASSIGNED", "Le dossier n'est plus disponible dans la file d'analyse.");
        }
        OffsetDateTime at = now();
        application.assignAnalyst(actorId, at);
        applications.saveAndFlush(application);
        statusHistory.save(new ApplicationStatusHistoryEntity(application.getId(), actorId,
                "EN_ANALYSE", "EN_COURS", "ANALYSIS_TAKEN", at));
        audit.recordAdministrative(actorId, "APPLICATION_ANALYSIS_TAKEN", "CREDIT_APPLICATION", reference, "{}");
        return detail(application, actorId, false);
    }

    @Transactional
    public ApplicationDto releaseCharge(Long actorId, boolean supervisor, String reference, String expectedVersion) {
        CreditApplicationEntity application = lock(reference, actorId, false);
        assertVersion(application, expectedVersion);
        if (!"EN_COURS".equals(application.getStatusCode())) throw conflict("APPLICATION_NOT_IN_PROGRESS", "Le dossier n'est pas en cours d'analyse.");
        if (!supervisor && !actorId.equals(application.getAssignedAnalystUserId())) {
            throw new DossierException(HttpStatus.FORBIDDEN, "ANALYSIS_NOT_ASSIGNED_TO_USER", "Seul l'analyste affecté peut libérer ce dossier.");
        }
        OffsetDateTime at = now();
        application.releaseToQueue(at);
        applications.saveAndFlush(application);
        statusHistory.save(new ApplicationStatusHistoryEntity(application.getId(), actorId,
                "EN_COURS", "EN_ANALYSE", "ANALYSIS_RELEASED", at));
        audit.recordAdministrative(actorId, "APPLICATION_ANALYSIS_RELEASED", "CREDIT_APPLICATION", reference, "{}");
        return detail(application, actorId, false);
    }

    @Transactional(readOnly = true)
    public List<AnalysisDto> analysisHistory(Long actorId, boolean advisorScope, String reference) {
        CreditApplicationEntity application = accessible(reference, actorId, advisorScope);
        return analyses.findByApplicationIdOrderByRevisionNumberDesc(application.getId()).stream().map(this::toAnalysisDto).toList();
    }

    @Transactional
    public ApplicationDto saveAnalysis(Long actorId, boolean supervisor, String reference,
            String expectedVersion, AnalysisRequest request) {
        CreditApplicationEntity application = lock(reference, actorId, false);
        assertVersion(application, expectedVersion);
        if (!"EN_COURS".equals(application.getStatusCode())) throw conflict("APPLICATION_NOT_IN_ANALYSIS", "Le dossier doit être en cours d'analyse.");
        if (!supervisor && !actorId.equals(application.getAssignedAnalystUserId())) {
            throw new DossierException(HttpStatus.FORBIDDEN, "ANALYSIS_NOT_ASSIGNED_TO_USER", "Seul l'analyste affecté peut enregistrer l'analyse.");
        }
        var solvency = simulationService.assessForAnalysis(application.getId());
        int revision = analyses.countByApplicationId(application.getId()) + 1;
        OffsetDateTime at = now();
        ApplicationAnalysisEntity analysis = analyses.saveAndFlush(new ApplicationAnalysisEntity(application.getId(), actorId,
                revision, solvency.debtRatio(), solvency.monthlyPayment(), solvency.repaymentCapacity(),
                solvency.eligible(), request == null ? null : normalizeOptional(request.observations()), at));
        application.touch(at);
        applications.saveAndFlush(application);
        audit.recordAdministrative(actorId, "APPLICATION_ANALYSIS_SAVED", "CREDIT_APPLICATION", reference,
                "{\"revision\":" + revision + "}");
        return detail(application, actorId, false);
    }

    @Transactional
    public ApplicationDto completeAnalysis(Long actorId, boolean supervisor, String reference, String expectedVersion) {
        CreditApplicationEntity application = lock(reference, actorId, false);
        assertVersion(application, expectedVersion);
        if (!"EN_COURS".equals(application.getStatusCode())) throw conflict("APPLICATION_NOT_IN_ANALYSIS", "Le dossier doit être en cours d'analyse.");
        if (!supervisor && !actorId.equals(application.getAssignedAnalystUserId())) {
            throw new DossierException(HttpStatus.FORBIDDEN, "ANALYSIS_NOT_ASSIGNED_TO_USER", "Seul l'analyste affecté peut terminer l'analyse.");
        }
        ApplicationAnalysisEntity latest = analyses.findFirstByApplicationIdOrderByRevisionNumberDesc(application.getId())
                .orElseThrow(() -> conflict("ANALYSIS_MISSING", "Enregistrez une analyse avant de la terminer."));
        latest.markCompleted();
        analyses.saveAndFlush(latest);
        OffsetDateTime at = now();
        application.awaitDecision(at);
        applications.saveAndFlush(application);
        statusHistory.save(new ApplicationStatusHistoryEntity(application.getId(), actorId,
                "EN_COURS", "EN_ATTENTE_DECISION", "ANALYSIS_COMPLETED", at));
        audit.recordAdministrative(actorId, "APPLICATION_ANALYSIS_COMPLETED", "CREDIT_APPLICATION", reference, "{}");
        notifyCreator(application, "Analyse terminée", "Le dossier " + reference + " attend une décision.", "ANALYSIS_COMPLETED", at);
        return detail(application, actorId, false);
    }

    @Transactional
    public ApplicationDto requestComplement(Long actorId, boolean supervisor, String reference, String expectedVersion,
            ComplementRequest request) {
        CreditApplicationEntity application = lock(reference, actorId, false);
        assertVersion(application, expectedVersion);
        if (!List.of("EN_COURS", "EN_ATTENTE_DECISION").contains(application.getStatusCode())) {
            throw conflict("APPLICATION_NOT_COMPLEMENTABLE", "Un complément ne peut être demandé que pendant l'instruction ou avant décision.");
        }
        if (!supervisor && !actorId.equals(application.getAssignedAnalystUserId())) {
            throw new DossierException(HttpStatus.FORBIDDEN, "ANALYSIS_NOT_ASSIGNED_TO_USER",
                    "Seul l'analyste affecté peut demander un complément.");
        }
        List<Long> requestedIds = request.requirementIds() == null ? List.of() : request.requirementIds().stream().distinct().toList();
        List<Long> validIds = requirements.findByApplicationIdOrderByIdAsc(application.getId()).stream()
                .map(ApplicationRequirementEntity::getId).toList();
        if (!validIds.containsAll(requestedIds)) throw new DossierException(HttpStatus.BAD_REQUEST,
                "INVALID_COMPLEMENT_REQUIREMENT", "Une exigence sélectionnée ne fait pas partie du dossier.");
        OffsetDateTime at = now();
        ApplicationComplementEntity complement = complements.saveAndFlush(new ApplicationComplementEntity(
                application.getId(), actorId, request.reason().trim(), at));
        complementRequirements.saveAll(requestedIds.stream()
                .map(id -> new ComplementRequirementEntity(complement.getId(), application.getId(), id)).toList());
        analyses.findFirstByApplicationIdOrderByRevisionNumberDesc(application.getId()).ifPresent(previous -> {
            previous.invalidate(); analyses.save(previous);
        });
        String oldStatus = application.getStatusCode();
        application.requestComplement(at);
        applications.saveAndFlush(application);
        statusHistory.save(new ApplicationStatusHistoryEntity(application.getId(), actorId, oldStatus,
                "COMPLEMENT_REQUIS", "COMPLEMENT_REQUESTED", at));
        notifyCreator(application, "Complément demandé", "Une information complémentaire est attendue pour le dossier " + reference + ".", "COMPLEMENT_REQUESTED", at);
        audit.recordAdministrative(actorId, "APPLICATION_COMPLEMENT_REQUESTED", "CREDIT_APPLICATION", reference, "{}");
        return detail(application, actorId, false);
    }

    @Transactional
    public ApplicationDto respondComplement(Long actorId, boolean advisorScope, String reference, Long complementId,
            ComplementResponseRequest request) {
        CreditApplicationEntity application = lock(reference, actorId, advisorScope);
        if (!"COMPLEMENT_REQUIS".equals(application.getStatusCode())) throw conflict("APPLICATION_NOT_AWAITING_COMPLEMENT", "Le dossier n'attend pas de réponse à un complément.");
        ApplicationComplementEntity complement = complements.lockByIdAndApplicationId(complementId, application.getId())
                .orElseThrow(() -> notFound("COMPLEMENT_NOT_FOUND", "Le complément est introuvable dans ce dossier."));
        if (!"EN_ATTENTE".equals(complement.getStatusCode())) throw conflict("COMPLEMENT_ALREADY_RESPONDED", "Ce complément n'attend plus de réponse.");
        OffsetDateTime at = now();
        complement.respond(request.responseText().trim(), at);
        complements.saveAndFlush(complement);
        application.touch(at);
        applications.saveAndFlush(application);
        audit.recordAdministrative(actorId, "APPLICATION_COMPLEMENT_RESPONDED", "CREDIT_APPLICATION", reference,
                "{\"complementId\":" + complementId + "}");
        notifyUser(complement.getRequestedByUserId(), application, "Réponse au complément reçue",
                "Une réponse a été ajoutée au dossier " + reference + ".", "COMPLEMENT_RESPONDED", at);
        return detail(application, actorId, advisorScope);
    }

    @Transactional
    public ApplicationDto closeComplement(Long actorId, boolean supervisor, String reference, String expectedVersion,
            Long complementId) {
        CreditApplicationEntity application = lock(reference, actorId, false);
        assertVersion(application, expectedVersion);
        if (!"COMPLEMENT_REQUIS".equals(application.getStatusCode())) throw conflict("APPLICATION_NOT_AWAITING_COMPLEMENT", "Le dossier n'est pas en attente de compléments.");
        if (!supervisor && !actorId.equals(application.getAssignedAnalystUserId())) {
            throw new DossierException(HttpStatus.FORBIDDEN, "ANALYSIS_NOT_ASSIGNED_TO_USER",
                    "Seul l'analyste affecté peut clôturer le complément.");
        }
        ApplicationComplementEntity complement = complements.lockByIdAndApplicationId(complementId, application.getId())
                .orElseThrow(() -> notFound("COMPLEMENT_NOT_FOUND", "Le complément est introuvable dans ce dossier."));
        if (!"REPONDU".equals(complement.getStatusCode())) throw conflict("COMPLEMENT_NOT_RESPONDED", "La réponse au complément doit être vérifiée avant clôture.");
        OffsetDateTime at = now();
        complement.close(at); complements.saveAndFlush(complement);
        application.touch(at);
        applications.saveAndFlush(application);
        if (!complements.existsByApplicationIdAndStatusCodeIn(application.getId(), List.of("EN_ATTENTE", "REPONDU"))) {
            application.releaseToQueue(at);
            applications.saveAndFlush(application);
            statusHistory.save(new ApplicationStatusHistoryEntity(application.getId(), actorId,
                    "COMPLEMENT_REQUIS", "EN_ANALYSE", "COMPLEMENTS_CLOSED", at));
        }
        audit.recordAdministrative(actorId, "APPLICATION_COMPLEMENT_CLOSED", "CREDIT_APPLICATION", reference,
                "{\"complementId\":" + complementId + "}");
        notifyCreator(application, "Complément clôturé", "La réponse du dossier " + reference + " a été vérifiée.", "COMPLEMENT_CLOSED", at);
        return detail(application, actorId, false);
    }

    @Transactional(readOnly = true)
    public DecisionAuthorizationDto decisionAuthorization(Long actorId, boolean advisorScope, String reference) {
        CreditApplicationEntity application = accessible(reference, actorId, advisorScope);
        UserEntity actor = users.findById(actorId).orElseThrow(() -> notFound("USER_NOT_FOUND", "Utilisateur introuvable."));
        String roleCode = actor.getRole().getRoleCode();
        FinancialAuthorizationEntity current = authorizations.findEffectiveForRole(roleCode, now()).orElse(null);
        BigDecimal requiredAmount = application.getRequestedAmount();
        boolean currentCanAuthorize = current != null && current.isCanValidate()
                && requiredAmount.compareTo(current.getMinAmount()) >= 0 && requiredAmount.compareTo(current.getMaxAmount()) <= 0;
        boolean analysisReady = "EN_ATTENTE_DECISION".equals(application.getStatusCode())
                && analyses.findFirstByApplicationIdOrderByRevisionNumberDesc(application.getId())
                    .map(item -> item.isCompleted() && item.isEligible()).orElse(false);
        String targetRole = analysisReady && !currentCanAuthorize
                ? escalationRole(requiredAmount,
                        current == null || !current.isCanValidate() ? BigDecimal.ZERO : current.getMaxAmount()) : null;
        String reason = !analysisReady ? "Le dossier n'est pas prêt pour une décision."
                : currentCanAuthorize ? "Habilitation suffisante pour le montant demandé."
                : targetRole == null ? "Aucun rôle habilité ne couvre le montant demandé."
                : "Transmission requise au rôle " + targetRole + ".";
        return new DecisionAuthorizationDto(currentCanAuthorize && analysisReady, roleCode, targetRole,
                current == null ? null : current.getMinAmount(), current == null ? null : current.getMaxAmount(), reason);
    }

    @Transactional
    public ApplicationDto decide(Long actorId, String reference, String expectedVersion,
            String type, DecisionRequest request) {
        CreditApplicationEntity application = lock(reference, actorId, false);
        assertVersion(application, expectedVersion);
        if (!"EN_ATTENTE_DECISION".equals(application.getStatusCode())) throw conflict("APPLICATION_NOT_AWAITING_DECISION", "Le dossier n'est pas en attente de décision.");
        ApplicationAnalysisEntity latest = analyses.findFirstByApplicationIdOrderByRevisionNumberDesc(application.getId())
                .filter(item -> item.isCompleted())
                .orElseThrow(() -> conflict("ANALYSIS_NOT_CURRENT", "Une analyse terminée et à jour est requise."));
        UserEntity actor = users.findById(actorId).orElseThrow(() -> notFound("USER_NOT_FOUND", "Utilisateur introuvable."));
        OffsetDateTime at = now();
        FinancialAuthorizationEntity authorization = null;
        BigDecimal snapshotAmount = application.getRequestedAmount();
        if ("ANALYSTE".equals(actor.getRole().getRoleCode())
                && !actorId.equals(application.getAssignedAnalystUserId())) {
            throw new DossierException(HttpStatus.FORBIDDEN, "ANALYSIS_NOT_ASSIGNED_TO_USER",
                    "Seul l'analyste affecté peut prendre une décision sur le dossier.");
        }
        if ("VALIDATION".equals(type)) {
            if (!latest.isEligible()) throw conflict("ANALYSIS_INELIGIBLE", "Une demande non éligible ne peut pas être validée.");
            if (application.getCreatedByUserId().equals(actorId)) throw new DossierException(HttpStatus.FORBIDDEN,
                    "SELF_APPROVAL_FORBIDDEN", "Le créateur du dossier ne peut pas valider sa demande.");
            if (request.approvedAmount() == null || request.approvedDurationMonths() == null || request.approvedAnnualRate() == null) {
                throw new DossierException(HttpStatus.BAD_REQUEST, "APPROVED_TERMS_REQUIRED", "Montant, durée et taux accordés sont obligatoires.");
            }
            if (request.approvedAmount().compareTo(application.getMinAmountSnapshot()) < 0
                    || request.approvedAmount().compareTo(application.getMaxAmountSnapshot()) > 0
                    || request.approvedAmount().compareTo(application.getRequestedAmount()) > 0
                    || request.approvedDurationMonths() < application.getMinDurationMonthsSnapshot()
                    || request.approvedDurationMonths() > application.getMaxDurationMonthsSnapshot()) {
                throw new DossierException(HttpStatus.BAD_REQUEST, "INVALID_APPROVED_TERMS", "Les conditions accordées dépassent la demande ou les bornes du produit figées au dossier.");
            }
            authorization = authorizations.lockEffectiveForRole(actor.getRole().getRoleCode(), at).orElse(null);
            if (authorization == null || !authorization.isCanValidate()
                    || !withinAuthorization(authorization, application.getRequestedAmount())
                    || !withinAuthorization(authorization, request.approvedAmount())) {
                String target = escalationRole(application.getRequestedAmount(),
                        authorization == null || !authorization.isCanValidate() ? BigDecimal.ZERO : authorization.getMaxAmount());
                throw new DossierException(HttpStatus.FORBIDDEN, "FINANCIAL_AUTHORIZATION_REQUIRED",
                        target == null ? "Aucun rôle configuré n'est habilité à valider ce montant."
                                : "Une habilitation supérieure du rôle " + target + " est requise.");
            }
            snapshotAmount = request.approvedAmount();
        } else if (!"REFUS".equals(type)) {
            throw new DossierException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_DECISION", "Cette décision n'est pas disponible dans le workflow validé.");
        }
        if ("REFUS".equals(type) && (request.reason() == null || request.reason().isBlank())) {
            throw new DossierException(HttpStatus.BAD_REQUEST, "DECISION_REASON_REQUIRED", "Un motif est obligatoire pour refuser le dossier.");
        }
        if (!"VALIDATION".equals(type) && !request.requiredGuarantees().isEmpty()) {
            throw new DossierException(HttpStatus.BAD_REQUEST, "GUARANTEES_REQUIRE_VALIDATION",
                    "Les garanties exigées doivent être rattachées à une décision de validation.");
        }
        ApplicationDecisionEntity decision = decisions.saveAndFlush(new ApplicationDecisionEntity(application.getId(),
                application.getCreatedByUserId(), latest.getId(), actorId, type,
                request.reason() == null ? null : normalizeOptional(request.reason()),
                "VALIDATION".equals(type) ? request.approvedAmount() : null,
                "VALIDATION".equals(type) ? request.approvedDurationMonths() : null,
                "VALIDATION".equals(type) ? request.approvedAnnualRate() : null, snapshotAmount, at));
        String newStatus = "VALIDATION".equals(type) ? "ACCEPTE" : "REFUSE";
        application.decide(newStatus, at); applications.saveAndFlush(application);
        for (DecisionRequest.RequiredGuarantee requiredGuarantee : request.requiredGuarantees()) {
            guarantees.require(actorId, actor.getRole().getRoleCode(), requiredGuarantee.guaranteeId(),
                    new ma.credit360.modules.credit.api.dto.GuaranteeRequirementRequest(
                            decision.getId(), requiredGuarantee.securedAmount()));
        }
        statusHistory.save(new ApplicationStatusHistoryEntity(application.getId(), actorId,
                "EN_ATTENTE_DECISION", newStatus, "DECISION_" + type, at));
        audit.recordAdministrative(actorId, "APPLICATION_DECISION_" + type, "CREDIT_APPLICATION", reference, "{}");
        notifyCreator(application, "Décision du dossier", "Une décision a été enregistrée pour le dossier " + reference + ".", "APPLICATION_DECISION", at);
        return detail(application, actorId, false);
    }

    @Transactional
    public ApplicationDto escalateDecision(Long actorId, String reference, String expectedVersion) {
        CreditApplicationEntity application = lock(reference, actorId, false);
        assertVersion(application, expectedVersion);
        if (!"EN_ATTENTE_DECISION".equals(application.getStatusCode())) throw conflict("APPLICATION_NOT_AWAITING_DECISION", "Le dossier n'est pas en attente de décision.");
        UserEntity actor = users.findById(actorId).orElseThrow(() -> notFound("USER_NOT_FOUND", "Utilisateur introuvable."));
        analyses.findFirstByApplicationIdOrderByRevisionNumberDesc(application.getId())
                .filter(item -> item.isCompleted() && item.isEligible())
                .orElseThrow(() -> conflict("ANALYSIS_NOT_CURRENT", "Une analyse terminée et éligible est requise avant transmission."));
        if ("ANALYSTE".equals(actor.getRole().getRoleCode())
                && !actorId.equals(application.getAssignedAnalystUserId())) {
            throw new DossierException(HttpStatus.FORBIDDEN, "ANALYSIS_NOT_ASSIGNED_TO_USER",
                    "Seul l'analyste affecté peut transmettre le dossier.");
        }
        OffsetDateTime at = now();
        FinancialAuthorizationEntity current = authorizations.lockEffectiveForRole(actor.getRole().getRoleCode(), at).orElse(null);
        if (current != null && current.isCanValidate() && withinAuthorization(current, application.getRequestedAmount())) {
            throw conflict("ESCALATION_NOT_REQUIRED", "L'habilitation de votre rôle couvre le montant demandé.");
        }
        String targetRole = escalationRole(application.getRequestedAmount(),
                current == null || !current.isCanValidate() ? BigDecimal.ZERO : current.getMaxAmount());
        if (targetRole == null) throw conflict("NO_HIGHER_AUTHORIZED_ROLE", "Aucun rôle supérieur actif ne couvre ce montant.");
        List<WorkflowNotificationEntity> recipients = new ArrayList<>();
        for (UserEntity recipient : users.findByRole_RoleCodeAndActiveTrueAndRole_ActiveTrue(targetRole)) {
            if (permissions.forUser(recipient).contains("UC-029")) recipients.add(new WorkflowNotificationEntity(
                    recipient.getId(), application.getId(), "Décision à instruire", "Le dossier " + reference
                            + " dépasse le seuil de votre niveau et attend une décision.", "DECISION_ESCALATED", at));
        }
        if (recipients.isEmpty()) throw conflict("NO_HIGHER_AUTHORIZED_USER", "Aucun utilisateur actif du rôle supérieur ne possède UC-029.");
        notifications.saveAll(recipients);
        application.touch(at);
        applications.saveAndFlush(application);
        statusHistory.save(new ApplicationStatusHistoryEntity(application.getId(), actorId,
                "EN_ATTENTE_DECISION", "EN_ATTENTE_DECISION", "DECISION_ESCALATED", at));
        audit.recordAdministrative(actorId, "APPLICATION_DECISION_ESCALATED", "CREDIT_APPLICATION", reference,
                "{\"targetRole\":\"" + targetRole + "\"}");
        return detail(application, actorId, false);
    }

    @Transactional(readOnly = true)
    public List<DecisionDto> decisionHistory(Long actorId, boolean advisorScope, String reference) {
        CreditApplicationEntity application = accessible(reference, actorId, advisorScope);
        return decisions.findByApplicationIdOrderByDecidedAtDesc(application.getId()).stream().map(this::toDecisionDto).toList();
    }

    private void notifyAnalysts(CreditApplicationEntity application, OffsetDateTime at) {
        List<WorkflowNotificationEntity> recipients = new ArrayList<>();
        for (UserEntity analyst : users.findByRole_RoleCodeAndActiveTrueAndRole_ActiveTrue("ANALYSTE")) {
            if (permissions.forUser(analyst).contains("UC-020")) {
                recipients.add(new WorkflowNotificationEntity(analyst.getId(), application.getId(),
                        "Nouveau dossier à analyser", "Le dossier " + application.getReference() + " a été soumis à l'analyse.",
                        "DOSSIER_SOUMIS_ANALYSE", at));
            }
        }
        if (!recipients.isEmpty()) notifications.saveAll(recipients);
    }

    private ApplicationDto detail(CreditApplicationEntity application, Long actorId, boolean advisorScope) {
        ClientDto client = clients.get(actorId, advisorScope, application.getClientId());
        List<ApplicationRequirementEntity> reqs = requirements.findByApplicationIdOrderByIdAsc(application.getId());
        List<SubmittedDocumentRepository.DocumentRow> docs = submittedDocuments.activeDocuments(application.getId());
        Map<Long, List<ApplicationDocumentDto>> byRequirement = new HashMap<>();
        docs.forEach(doc -> byRequirement.computeIfAbsent(doc.getRequirementId(), ignored -> new ArrayList<>())
                .add(new ApplicationDocumentDto(doc.getId(), doc.getRequirementId(), doc.getOriginalName(),
                        doc.getMediaType(), doc.getSizeBytes(), toOffsetDateTime(doc.getUploadedAt()))));
        List<Long> missing = requirements.missingRequiredIds(application.getId());
        List<ApplicationRequirementDto> checklist = reqs.stream().map(req -> {
            List<ApplicationDocumentDto> linked = byRequirement.getOrDefault(req.getId(), List.of());
            return new ApplicationRequirementDto(req.getId(), req.getLabelSnapshot(), req.isRequiredSnapshot(),
                    !linked.isEmpty(), linked);
        }).toList();
        List<AnalysisDto> analysisHistory = analyses.findByApplicationIdOrderByRevisionNumberDesc(application.getId())
                .stream().map(this::toAnalysisDto).toList();
        List<ComplementDto> complementHistory = complements.findByApplicationIdOrderByRequestedAtDesc(application.getId())
                .stream().map(this::toComplementDto).toList();
        List<DecisionDto> decisionHistory = decisions.findByApplicationIdOrderByDecidedAtDesc(application.getId())
                .stream().map(this::toDecisionDto).toList();
        List<ApplicationStatusEventDto> events = statusHistory.findByApplicationIdOrderByOccurredAtDesc(application.getId())
                .stream().map(item -> new ApplicationStatusEventDto(item.getOldStatus(), item.getNewStatus(),
                        item.getActionCode(), item.getComment(), item.getActorUserId(), item.getOccurredAt())).toList();
        return new ApplicationDto(application.getId(), application.getReference(), application.getStatusCode(), client,
                application.getAssignedAnalystUserId(),
                application.getProductCode(), application.getProductLabelSnapshot(), application.getProductFamilySnapshot(),
                application.getRequestedAmount(), application.getDurationMonths(), application.getMonthlyIncome(),
                application.getMonthlyCharges(), application.getAnnualRateSnapshot(), application.getMinAmountSnapshot(),
                application.getMaxAmountSnapshot(), application.getMinDurationMonthsSnapshot(),
                application.getMaxDurationMonthsSnapshot(), application.getProductVersionSnapshot(),
                application.getCreatedAt(), application.getUpdatedAt(), encodeVersion(application.getRowVersion()),
                missing.isEmpty(), missing, checklist, analysisHistory, complementHistory, decisionHistory, events);
    }

    private AnalysisDto toAnalysisDto(ApplicationAnalysisEntity item) {
        return new AnalysisDto(item.getId(), item.getRevisionNumber(), item.getDebtRatio().toPlainString(),
                item.getEstimatedMonthlyPayment().toPlainString(), item.getRepaymentCapacity().toPlainString(),
                item.isEligible(), item.getObservations(), item.isCompleted(), item.getAnalyzedAt());
    }

    private ComplementDto toComplementDto(ApplicationComplementEntity item) {
        List<Long> ids = complementRequirements.findByIdComplementId(item.getId()).stream()
                .map(row -> row.getId().getRequirementId()).toList();
        return new ComplementDto(item.getId(), item.getStatusCode(), item.getReason(), item.getResponseText(),
                ids, item.getRequestedByUserId(), item.getRequestedAt(), item.getRespondedAt());
    }

    private DecisionDto toDecisionDto(ApplicationDecisionEntity item) {
        return new DecisionDto(item.getId(), item.getDecisionType(), item.getReason(),
                decimalText(item.getApprovedAmount()), item.getApprovedDurationMonths(),
                decimalText(item.getApprovedAnnualRate()), item.getAuthorizationSnapshotAmount().toPlainString(),
                item.getCurrencyCode(), item.getDecidedByUserId(), item.getDecidedAt());
    }

    private void notifyCreator(CreditApplicationEntity application, String title, String message, String type, OffsetDateTime at) {
        notifyUser(application.getCreatedByUserId(), application, title, message, type, at);
    }

    private void notifyUser(Long recipientId, CreditApplicationEntity application, String title,
            String message, String type, OffsetDateTime at) {
        if (recipientId != null) notifications.save(new WorkflowNotificationEntity(recipientId,
                application.getId(), title, message, type, at));
    }

    private String escalationRole(BigDecimal amount, BigDecimal currentMaximum) {
        return authorizations.findEffectiveValidators(now()).stream()
                .filter(item -> item.getMaxAmount().compareTo(currentMaximum) > 0)
                .filter(item -> item.getMinAmount().compareTo(amount) <= 0 && item.getMaxAmount().compareTo(amount) >= 0)
                .min(java.util.Comparator.comparing(FinancialAuthorizationEntity::getMaxAmount))
                .map(item -> item.getRole().getRoleCode()).orElse(null);
    }

    private static boolean withinAuthorization(FinancialAuthorizationEntity authorization, BigDecimal amount) {
        return amount.compareTo(authorization.getMinAmount()) >= 0 && amount.compareTo(authorization.getMaxAmount()) <= 0;
    }

    private static String decimalText(BigDecimal amount) { return amount == null ? null : amount.toPlainString(); }

    private static String normalizeOptional(String value) {
        if (value == null) return null;
        String normalized = value.trim();
        return normalized.isEmpty() ? null : normalized;
    }

    static OffsetDateTime toOffsetDateTime(microsoft.sql.DateTimeOffset value) {
        return value.getOffsetDateTime();
    }

    private CreditApplicationEntity accessible(String reference, Long actorId, boolean advisorScope) {
        CreditApplicationEntity app = applications.findByReference(reference)
                .orElseThrow(() -> notFound("APPLICATION_NOT_FOUND", "Dossier introuvable."));
        if (advisorScope && !actorId.equals(app.getCreatedByUserId())) {
            throw new DossierException(HttpStatus.FORBIDDEN, "APPLICATION_OUT_OF_SCOPE", "Ce dossier ne relève pas de votre périmètre.");
        }
        return app;
    }

    private CreditApplicationEntity lock(String reference, Long actorId, boolean advisorScope) {
        return applications.lockAccessible(reference, actorId, advisorScope)
                .orElseThrow(() -> advisorScope && applications.findByReference(reference).isPresent()
                        ? new DossierException(HttpStatus.FORBIDDEN, "APPLICATION_OUT_OF_SCOPE", "Ce dossier ne relève pas de votre périmètre.")
                        : notFound("APPLICATION_NOT_FOUND", "Dossier introuvable."));
    }

    private static void requireEditable(CreditApplicationEntity application) {
        if (!"A_COMPLETER".equals(application.getStatusCode()) && !"COMPLEMENT_REQUIS".equals(application.getStatusCode())) {
            throw conflict("APPLICATION_NOT_EDITABLE", "Le dossier n'est plus dans un état autorisant cette modification.");
        }
    }

    private static void validateFinancials(CreditApplicationEntity application, BigDecimal amount, int duration,
            BigDecimal income, BigDecimal charges) {
        if (amount.compareTo(application.getMinAmountSnapshot()) < 0 || amount.compareTo(application.getMaxAmountSnapshot()) > 0
                || duration < application.getMinDurationMonthsSnapshot() || duration > application.getMaxDurationMonthsSnapshot()
                || income.signum() <= 0 || charges.signum() < 0) {
            throw new DossierException(HttpStatus.BAD_REQUEST, "INVALID_APPLICATION_FINANCIALS",
                    "Les conditions financières ne respectent pas les limites figées du produit.");
        }
    }

    private static void assertVersion(CreditApplicationEntity application, String expected) {
        if (expected == null || !encodeVersion(application.getRowVersion()).equals(normalizeVersion(expected))) {
            throw conflict("STALE_APPLICATION_VERSION", "Le dossier a changé. Rechargez-le avant de réessayer.");
        }
    }

    private static String encodeVersion(byte[] version) { return version == null ? null : Base64.getUrlEncoder().withoutPadding().encodeToString(version); }
    private static String normalizeVersion(String version) {
        String value = version.trim(); if (value.startsWith("W/")) value = value.substring(2).trim();
        if (value.length() > 1 && value.startsWith("\"") && value.endsWith("\"")) value = value.substring(1, value.length() - 1);
        return value;
    }
    private static String escapeLike(String text) { return text.replace("[", "[[]").replace("%", "[%]").replace("_", "[_]"); }
    private static OffsetDateTime now() { return OffsetDateTime.now(ZoneOffset.UTC); }
    private static DossierException notFound(String code, String message) { return new DossierException(HttpStatus.NOT_FOUND, code, message); }
    private static DossierException conflict(String code, String message) { return new DossierException(HttpStatus.CONFLICT, code, message); }
}
