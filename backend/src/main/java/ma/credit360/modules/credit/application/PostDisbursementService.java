package ma.credit360.modules.credit.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.auth.application.EffectivePermissionService;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.admin.infrastructure.persistence.entity.FinancialAuthorizationEntity;
import ma.credit360.modules.admin.infrastructure.persistence.repository.FinancialAuthorizationRepository;
import ma.credit360.modules.credit.api.dto.CollateralDto;
import ma.credit360.modules.credit.api.dto.ConsentDocumentOptionDto;
import ma.credit360.modules.credit.api.dto.CreditDto;
import ma.credit360.modules.credit.api.dto.CloseCreditDto;
import ma.credit360.modules.credit.api.dto.CollectionActionDto;
import ma.credit360.modules.credit.api.dto.CreateCollectionActionRequest;
import ma.credit360.modules.credit.api.dto.DelinquencyDto;
import ma.credit360.modules.credit.api.dto.RepaymentAllocationRequest;
import ma.credit360.modules.credit.api.dto.RepaymentDto;
import ma.credit360.modules.credit.api.dto.RecordRepaymentRequest;
import ma.credit360.modules.credit.api.dto.CreateReleaseRequest;
import ma.credit360.modules.credit.api.dto.ReleaseDecisionRequest;
import ma.credit360.modules.credit.api.dto.ReleaseDto;
import ma.credit360.modules.credit.api.dto.InsuranceDto;
import ma.credit360.modules.credit.api.dto.DeleteInsuranceRateResultDto;
import ma.credit360.modules.credit.api.dto.InsuranceProposalRequest;
import ma.credit360.modules.credit.api.dto.InsuranceSubscribeRequest;
import ma.credit360.modules.credit.api.dto.InsuranceCancelRequest;
import ma.credit360.modules.credit.api.dto.InsuranceRateDto;
import ma.credit360.modules.credit.api.dto.InsuranceCreditOptionDto;
import ma.credit360.modules.credit.api.dto.InsuranceTypeOptionDto;
import ma.credit360.modules.credit.api.dto.UpdateInsuranceRateRequest;
import ma.credit360.modules.credit.api.dto.TopUpSimulationRequest;
import ma.credit360.modules.credit.api.dto.TopUpSimulationDto;
import ma.credit360.modules.credit.api.dto.CreateTopUpRequest;
import ma.credit360.modules.credit.api.dto.TopUpDto;
import ma.credit360.modules.credit.api.dto.TopUpApplicationOptionDto;
import ma.credit360.modules.credit.api.dto.TopUpCreditOptionDto;
import ma.credit360.modules.credit.api.dto.TopUpInstallmentDto;
import ma.credit360.modules.credit.api.dto.ReleaseCreditOptionDto;
import ma.credit360.modules.dossier.application.DossierException;
import ma.credit360.modules.dossier.application.PrivateFileStorage;
import ma.credit360.modules.dossier.application.UploadContentValidator;
import ma.credit360.modules.dossier.application.VerifiedUpload;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.StoredFileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class PostDisbursementService {
    private static final BigDecimal ZERO = new BigDecimal("0.00");
    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final EffectivePermissionService permissions;
    private final AuditService audit;
    private final StoredFileRepository storedFiles;
    private final PrivateFileStorage storage;
    private final UploadContentValidator uploadValidator;
    private final PostOctroiPdfGenerator pdf;
    private final FinancialAuthorizationRepository financialAuthorizations;
    private final CreditLifecycleService lifecycle;

    public PostDisbursementService(JdbcTemplate jdbc, UserRepository users, EffectivePermissionService permissions,
            AuditService audit, StoredFileRepository storedFiles, PrivateFileStorage storage,
            UploadContentValidator uploadValidator, PostOctroiPdfGenerator pdf,
            FinancialAuthorizationRepository financialAuthorizations, CreditLifecycleService lifecycle) {
        this.jdbc = jdbc; this.users = users; this.permissions = permissions; this.audit = audit;
        this.storedFiles = storedFiles; this.storage = storage; this.uploadValidator = uploadValidator; this.pdf = pdf;
        this.financialAuthorizations = financialAuthorizations;
        this.lifecycle = lifecycle;
    }

    @Transactional
    public RepaymentDto recordRepayment(long actorId, boolean advisorScope, String creditReference, RecordRepaymentRequest request) {
        UserEntity actor = require(actorId, "UC-040");
        CreditRow credit = lockCredit(creditReference, actorId, advisorScope);
        if (!"ACTIF".equals(credit.status())) throw conflict("CREDIT_NOT_ACTIVE", "Le remboursement concerne uniquement un crédit actif.");
        BigDecimal amount = money(request.amount());
        List<RepaymentAllocationRequest> requested = normalizeAllocations(request.allocations());
        BigDecimal allocated = requested.stream().map(a -> money(a.principalAmount()).add(money(a.interestAmount())))
                .reduce(ZERO, BigDecimal::add);
        if (allocated.compareTo(amount) != 0) throw bad("REPAYMENT_ALLOCATION_MISMATCH", "La somme des affectations doit être égale au paiement.");

        ExistingPayment previous = jdbc.query("SELECT id,credit_id,amount FROM dbo.repayments WHERE payment_reference=?",
                rs -> rs.next() ? new ExistingPayment(rs.getLong(1), rs.getLong(2), rs.getBigDecimal(3)) : null,
                request.paymentReference().trim());
        if (previous != null) {
            if (previous.creditId() != credit.id() || previous.amount().compareTo(amount) != 0
                    || !sameAllocations(previous.id(), requested))
                throw conflict("PAYMENT_REFERENCE_REUSED", "Cette référence de paiement est déjà associée à un contenu différent.");
            return repaymentDto(previous.id(), creditReference, request.paymentReference().trim(), amount, requested);
        }

        Map<Integer, InstallmentRow> installments = lockInstallments(credit.id()).stream()
                .collect(Collectors.toMap(InstallmentRow::number, Function.identity()));
        BigDecimal principalPaid = ZERO;
        for (RepaymentAllocationRequest allocation : requested) {
            InstallmentRow row = installments.get(allocation.installmentNumber());
            if (row == null) throw bad("INSTALLMENT_NOT_FOUND", "Une échéance indiquée n'appartient pas à ce crédit.");
            BigDecimal p = money(allocation.principalAmount()), i = money(allocation.interestAmount());
            if (p.compareTo(row.remainingPrincipal()) > 0 || i.compareTo(row.remainingInterest()) > 0)
                throw conflict("INSTALLMENT_OVERPAYMENT", "Une affectation dépasse le montant restant de son échéance.");
            principalPaid = principalPaid.add(p);
        }

        OffsetDateTime now = now();
        Long repaymentId = jdbc.queryForObject("INSERT dbo.repayments(credit_id,payment_reference,amount,paid_at,payment_mode,recorded_by_user_id) OUTPUT INSERTED.id VALUES(?,?,?,?,N'SIMULATION',?)",
                Long.class, credit.id(), request.paymentReference().trim(), amount, now, actorId);
        for (RepaymentAllocationRequest allocation : requested) {
            InstallmentRow row = installments.get(allocation.installmentNumber());
            jdbc.update("INSERT dbo.repayment_allocations(repayment_id,installment_id,credit_id,principal_amount,interest_amount) VALUES(?,?,?,?,?)",
                    repaymentId, row.id(), credit.id(), money(allocation.principalAmount()), money(allocation.interestAmount()));
            BigDecimal remainingPrincipal = row.remainingPrincipal().subtract(money(allocation.principalAmount()));
            BigDecimal remainingInterest = row.remainingInterest().subtract(money(allocation.interestAmount()));
            String status = remainingPrincipal.signum() == 0 && remainingInterest.signum() == 0 ? "PAYEE" : "PARTIELLEMENT_PAYEE";
            jdbc.update("UPDATE dbo.installments SET status_code=? WHERE id=? AND credit_id=?", status, row.id(), credit.id());
            if ("PAYEE".equals(status)) jdbc.update("UPDATE dbo.delinquency_alerts SET status_code=N'REGULARISEE',regularized_at=? WHERE installment_id=? AND status_code=N'OUVERTE'", now, row.id());
        }
        BigDecimal outstanding = credit.outstanding().subtract(principalPaid);
        if (outstanding.signum() < 0) throw conflict("PRINCIPAL_OVERPAYMENT", "Le paiement dépasse le capital restant dû.");
        int changed = jdbc.update("UPDATE dbo.credits SET outstanding_principal=? WHERE id=? AND status_code=N'ACTIF' AND outstanding_principal=?",
                outstanding, credit.id(), credit.outstanding());
        if (changed != 1) throw conflict("CREDIT_CHANGED", "Le solde du crédit a changé; rechargez les données puis réessayez.");
        audit.recordAdministrative(actorId, "CREDIT_REPAYMENT_RECORDED", "CREDIT", creditReference,
                "{\"paymentReference\":\"" + safeJson(request.paymentReference().trim()) + "\",\"amount\":" + amount.toPlainString() + "}");
        return new RepaymentDto(repaymentId, creditReference, request.paymentReference().trim(), amount, now, requested);
    }

    @Transactional
    public CloseCreditDto closeCredit(long actorId, boolean advisorScope, String reference) {
        require(actorId, "UC-041");
        CreditRow credit = lockCredit(reference, actorId, advisorScope);
        if (!"ACTIF".equals(credit.status())) throw conflict("CREDIT_NOT_ACTIVE", "Le crédit n'est pas actif.");
        if (credit.outstanding().signum() != 0) throw conflict("CREDIT_BALANCE_REMAINS", "Le capital restant dû doit être nul avant la clôture.");
        Integer unpaid = jdbc.queryForObject("SELECT COUNT(*) FROM dbo.installments i WHERE i.credit_id=? AND (i.status_code<>N'PAYEE' OR i.principal_due>COALESCE((SELECT SUM(x.principal_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0) OR i.interest_due>COALESCE((SELECT SUM(x.interest_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0))", Integer.class, credit.id());
        if (unpaid != null && unpaid != 0) throw conflict("CREDIT_OBLIGATIONS_REMAIN", "Toutes les échéances doivent être réglées avant la clôture.");
        Boolean pending = jdbc.queryForObject("SELECT CASE WHEN EXISTS(SELECT 1 FROM dbo.top_up_requests WHERE existing_credit_id=? AND status_code IN (N'EN_ATTENTE',N'VALIDEE')) OR EXISTS(SELECT 1 FROM dbo.release_requests r JOIN dbo.collaterals c ON c.id=r.collateral_id WHERE c.credit_id=? AND r.status_code IN (N'EN_ATTENTE',N'VALIDEE')) THEN 1 ELSE 0 END", Boolean.class, credit.id(), credit.id());
        if (Boolean.TRUE.equals(pending)) throw conflict("CREDIT_OPERATION_PENDING", "Une opération post-octroi est encore en attente.");
        int changed = jdbc.update("UPDATE dbo.credits SET status_code=N'SOLDE' WHERE id=? AND status_code=N'ACTIF' AND outstanding_principal=0", credit.id());
        if (changed != 1) throw conflict("CREDIT_CHANGED", "Le crédit a changé; rechargez les données puis réessayez.");
        jdbc.update("UPDATE dbo.credit_applications SET status_code=N'SOLDE',updated_at=? WHERE id=? AND status_code=N'MIS_EN_PLACE'", now(), credit.applicationId());
        jdbc.update("INSERT dbo.application_status_history(application_id,actor_user_id,old_status,new_status,action_code) VALUES(?,?,N'MIS_EN_PLACE',N'SOLDE',N'CREDIT_CLOSED')", credit.applicationId(), actorId);
        openAutomaticReleaseTracking(actorId,credit.id());
        audit.recordAdministrative(actorId, "CREDIT_CLOSED", "CREDIT", reference, "{\"outstandingPrincipal\":0}");
        return new CloseCreditDto(reference, "SOLDE", ZERO);
    }

    /** Idempotent system job. Thresholds are the documented 30/60/90 day levels. */
    @Transactional
    public int detectDelinquencies(LocalDate referenceDate) {
        List<InstallmentRow> rows = jdbc.query("SELECT i.id,i.credit_id,i.installment_number,i.due_date,i.principal_due,i.interest_due,"
                + "i.principal_due-COALESCE((SELECT SUM(x.principal_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0) remaining_principal,"
                + "i.interest_due-COALESCE((SELECT SUM(x.interest_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0) remaining_interest,"
                + "c.outstanding_principal,a.created_by_user_id,c.reference,c.status_code "
                + "FROM dbo.installments i WITH (UPDLOCK,ROWLOCK) JOIN dbo.credits c ON c.id=i.credit_id JOIN dbo.credit_applications a ON a.id=c.application_id "
                + "WHERE c.status_code=N'ACTIF' AND i.due_date<? AND i.status_code<>N'PAYEE' ORDER BY i.due_date,i.id",
                (rs,n)->new InstallmentRow(rs.getLong(1),rs.getLong(2),rs.getInt(3),rs.getDate(4).toLocalDate(),rs.getBigDecimal(5),rs.getBigDecimal(6),rs.getBigDecimal(7),rs.getBigDecimal(8)), referenceDate);
        int changed = 0;
        for (InstallmentRow row : rows) {
            BigDecimal remaining = row.remainingPrincipal().add(row.remainingInterest());
            Integer open = jdbc.queryForObject("SELECT COUNT(*) FROM dbo.delinquency_alerts WITH (UPDLOCK,HOLDLOCK) WHERE installment_id=? AND status_code=N'OUVERTE'", Integer.class, row.id());
            if (remaining.signum() <= 0) {
                if (open != null && open > 0) jdbc.update("UPDATE dbo.delinquency_alerts SET status_code=N'REGULARISEE',regularized_at=? WHERE installment_id=? AND status_code=N'OUVERTE'", now(), row.id());
                continue;
            }
            long days = ChronoUnit.DAYS.between(row.dueDate(), referenceDate);
            if (days < 30) continue;
            int daysLate = Math.toIntExact(Math.min(Integer.MAX_VALUE, days));
            String level = days >= 90 ? "TROISIEME_IMPAYE" : days >= 60 ? "DEUXIEME_IMPAYE" : "PREMIER_IMPAYE";
            if (open == null || open == 0) jdbc.update("INSERT dbo.delinquency_alerts(installment_id,opened_on,days_late_at_last_check,level_code,status_code) VALUES(?,?,?,?,N'OUVERTE')", row.id(), referenceDate, daysLate, level);
            else jdbc.update("UPDATE dbo.delinquency_alerts SET days_late_at_last_check=?,level_code=? WHERE installment_id=? AND status_code=N'OUVERTE'", daysLate, level, row.id());
            changed++;
        }
        if (changed > 0) audit.recordAdministrative(null,"DELINQUENCY_DETECTION_RUN","DELINQUENCY_JOB",referenceDate.toString(),"{\"alertRowsChanged\":"+changed+"}");
        return changed;
    }

    @Transactional(readOnly = true)
    public List<DelinquencyDto> delinquencies(long actorId, boolean advisorScope, boolean includeClosed) {
        require(actorId, "UC-043");
        List<DelinquencyDto> result = jdbc.query("SELECT d.id,i.id,i.installment_number,c.reference,a.reference,CONCAT(cl.first_name,N' ',cl.last_name),i.due_date,DATEDIFF(day,i.due_date,CONVERT(date,SYSUTCDATETIME())),COALESCE(d.level_code,N'RETARD'),COALESCE(d.status_code,N'SANS_ALERTE'),"
                + "i.principal_due-COALESCE((SELECT SUM(x.principal_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0),"
                + "i.interest_due-COALESCE((SELECT SUM(x.interest_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0) "
                + "FROM dbo.installments i JOIN dbo.credits c ON c.id=i.credit_id JOIN dbo.credit_applications a ON a.id=c.application_id JOIN dbo.clients cl ON cl.id=a.client_id "
                + "OUTER APPLY (SELECT TOP (1) da.id,da.days_late_at_last_check,da.level_code,da.status_code,da.opened_on FROM dbo.delinquency_alerts da WHERE da.installment_id=i.id ORDER BY CASE WHEN da.status_code=N'OUVERTE' THEN 0 ELSE 1 END,da.opened_on DESC,da.id DESC) d "
                + "WHERE c.status_code=N'ACTIF' AND i.due_date<CONVERT(date,SYSUTCDATETIME()) AND ((i.principal_due>COALESCE((SELECT SUM(x.principal_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0) OR i.interest_due>COALESCE((SELECT SUM(x.interest_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0)) OR (?=1 AND d.status_code=N'REGULARISEE')) AND (?=1 OR d.status_code IS NULL OR d.status_code=N'OUVERTE') AND (?=0 OR a.created_by_user_id=?) ORDER BY i.due_date,i.id",
                (rs,n)->new DelinquencyDto(rs.getObject(1)==null?null:rs.getLong(1),rs.getLong(2),rs.getInt(3),rs.getString(4),rs.getString(5),rs.getString(6),rs.getDate(7).toLocalDate(),rs.getInt(8),rs.getString(9),rs.getString(10),rs.getBigDecimal(11),rs.getBigDecimal(12),List.of()),
                includeClosed?1:0, includeClosed?1:0, advisorScope?1:0, actorId);
        return result.stream().map(d -> new DelinquencyDto(d.id(),d.installmentId(),d.installmentNumber(),d.creditReference(),d.applicationReference(),d.clientName(),d.dueDate(),d.daysLate(),d.level(),d.status(),d.principalRemaining(),d.interestRemaining(),d.id()==null?List.of():collectionActions(d.id()))).toList();
    }

    @Transactional
    public CollectionActionDto addCollectionAction(long actorId, boolean advisorScope, long alertId, CreateCollectionActionRequest request) {
        require(actorId, "UC-044");
        AlertRow alert = jdbc.query("SELECT d.id,d.status_code,a.created_by_user_id,c.reference,a.reference FROM dbo.delinquency_alerts d WITH (UPDLOCK,ROWLOCK) JOIN dbo.installments i ON i.id=d.installment_id JOIN dbo.credits c ON c.id=i.credit_id JOIN dbo.credit_applications a ON a.id=c.application_id WHERE d.id=? AND (?=0 OR a.created_by_user_id=?)",
                rs->rs.next()?new AlertRow(rs.getLong(1),rs.getString(2),rs.getLong(3),rs.getString(4),rs.getString(5)):null,alertId,advisorScope?1:0,actorId);
        if (alert==null) throw notFound("DELINQUENCY_NOT_FOUND","L'impayé est introuvable dans votre périmètre.");
        if (!"OUVERTE".equals(alert.status())) throw conflict("DELINQUENCY_REGULARIZED","Une action ne peut être ajoutée qu'à un impayé ouvert.");
        OffsetDateTime at=now();
        UUID fileId=null;
        if ("MISE_EN_DEMEURE".equals(request.actionType())) {
            byte[] bytes=pdf.generate("AVIS DE MISE EN DEMEURE — BROUILLON PFE",List.of("Document de démonstration sans valeur juridique.","Crédit: "+alert.creditReference(),"Dossier: "+alert.applicationReference(),"Motif: "+request.reason(),"Émis le: "+at));
            var stored=storage.store(new VerifiedUpload("mise-en-demeure-"+alert.id()+".pdf","application/pdf",bytes));
            storedFiles.saveAndFlush(stored.metadata()); fileId=stored.metadata().getId();
        }
        Long id=jdbc.queryForObject("INSERT dbo.collection_actions(alert_id,actor_user_id,action_type,reason,file_id,occurred_at) OUTPUT INSERTED.id VALUES(?,?,?,?,?,?)",Long.class,alertId,actorId,request.actionType(),request.reason().trim(),fileId,at);
        audit.recordAdministrative(actorId,"COLLECTION_ACTION_"+request.actionType(),"DELINQUENCY",Long.toString(alertId),"{\"creditReference\":\""+safeJson(alert.creditReference())+"\"}");
        return new CollectionActionDto(id,request.actionType(),request.reason().trim(),at);
    }

    @Transactional(readOnly=true)
    public List<CollateralDto> activeCollaterals(long actorId, boolean advisorScope, String creditReference) {
        require(actorId,"UC-050"); CreditRow credit=lockCredit(creditReference,actorId,advisorScope);
        if(!"SOLDE".equals(credit.status())) throw conflict("CREDIT_NOT_SETTLED","Les garanties ne peuvent être libérées qu'après le solde du crédit.");
        return jdbc.query("SELECT id,collateral_type,description,status_code FROM dbo.collaterals WHERE credit_id=? AND status_code=N'ACTIVE' ORDER BY id",
                (rs,n)->new CollateralDto(rs.getLong(1),creditReference,rs.getString(2),rs.getString(3),rs.getString(4)),credit.id());
    }

    @Transactional(readOnly=true)
    public List<TopUpCreditOptionDto> topUpCreditOptions(long actorId, boolean advisorScope) {
        require(actorId,"UC-045");
        return jdbc.query("SELECT c.reference,a.reference,CONCAT(cl.first_name,N' ',cl.last_name),c.outstanding_principal,c.currency_code "
                + "FROM dbo.credits c JOIN dbo.credit_applications a ON a.id=c.application_id JOIN dbo.clients cl ON cl.id=a.client_id "
                + "WHERE c.status_code=N'ACTIF' AND c.outstanding_principal>0 AND (?=0 OR a.created_by_user_id=?) ORDER BY c.reference",
                (rs,n)->new TopUpCreditOptionDto(rs.getString(1),rs.getString(2),rs.getString(3),rs.getBigDecimal(4),rs.getString(5).trim()),
                advisorScope?1:0,actorId);
    }

    @Transactional(readOnly=true)
    public List<TopUpInstallmentDto> topUpInstallments(long actorId, boolean advisorScope, String reference) {
        require(actorId,"UC-045"); CreditRow credit=findCreditForSelection(reference,actorId,advisorScope);
        if(!"ACTIF".equals(credit.status())) throw conflict("CREDIT_NOT_ACTIVE","La recharge requiert un crédit actif.");
        return jdbc.query("SELECT i.installment_number,i.due_date,"
                + "i.principal_due-COALESCE((SELECT SUM(x.principal_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0),"
                + "i.interest_due-COALESCE((SELECT SUM(x.interest_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0) "
                + "FROM dbo.installments i WHERE i.credit_id=? AND (i.principal_due>COALESCE((SELECT SUM(x.principal_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0) "
                + "OR i.interest_due>COALESCE((SELECT SUM(x.interest_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0)) ORDER BY i.installment_number",
                (rs,n)->new TopUpInstallmentDto(rs.getInt(1),rs.getDate(2).toLocalDate(),rs.getBigDecimal(3),rs.getBigDecimal(4)),credit.id());
    }

    @Transactional(readOnly=true)
    public List<TopUpApplicationOptionDto> eligibleTopUpApplications(long actorId, boolean advisorScope, String creditReference) {
        require(actorId,"UC-045"); CreditRow credit=findCreditForSelection(creditReference,actorId,advisorScope);
        if(!"ACTIF".equals(credit.status())) throw conflict("CREDIT_NOT_ACTIVE","La recharge requiert un crédit actif.");
        Long clientId=jdbc.queryForObject("SELECT client_id FROM dbo.credit_applications WHERE id=?",Long.class,credit.applicationId());
        return jdbc.query("SELECT a.reference,CONCAT(cl.first_name,N' ',cl.last_name),a.product_label_snapshot,a.requested_amount,a.duration_months "
                + "FROM dbo.credit_applications a JOIN dbo.clients cl ON cl.id=a.client_id WHERE a.client_id=? AND a.status_code=N'SIGNE' "
                + "AND (?=0 OR a.created_by_user_id=?) AND NOT EXISTS(SELECT 1 FROM dbo.top_up_requests t WHERE t.new_application_id=a.id) "
                + "ORDER BY a.updated_at DESC,a.id DESC",
                (rs,n)->new TopUpApplicationOptionDto(rs.getString(1),rs.getString(2),rs.getString(3),rs.getBigDecimal(4),rs.getInt(5)),
                clientId,advisorScope?1:0,actorId);
    }

    @Transactional(readOnly=true)
    public List<ReleaseCreditOptionDto> releaseCreditOptions(long actorId, boolean advisorScope) {
        require(actorId,"UC-050");
        return jdbc.query("SELECT DISTINCT c.reference,a.reference,CONCAT(cl.first_name,N' ',cl.last_name) FROM dbo.credits c "
                + "JOIN dbo.credit_applications a ON a.id=c.application_id JOIN dbo.clients cl ON cl.id=a.client_id "
                + "JOIN dbo.collaterals col ON col.credit_id=c.id AND col.status_code=N'ACTIVE' "
                + "WHERE c.status_code=N'SOLDE' AND (?=0 OR a.created_by_user_id=?) ORDER BY c.reference",
                (rs,n)->new ReleaseCreditOptionDto(rs.getString(1),rs.getString(2),rs.getString(3)),advisorScope?1:0,actorId);
    }

    @Transactional
    public ReleaseDto requestRelease(long actorId,boolean advisorScope,CreateReleaseRequest request) {
        require(actorId,"UC-050");
        CollateralRow collateral=jdbc.query("SELECT col.id,col.credit_id,c.reference,c.status_code,a.created_by_user_id FROM dbo.collaterals col WITH (UPDLOCK,ROWLOCK) JOIN dbo.credits c ON c.id=col.credit_id JOIN dbo.credit_applications a ON a.id=c.application_id WHERE col.id=? AND (?=0 OR a.created_by_user_id=?)",
                rs->rs.next()?new CollateralRow(rs.getLong(1),rs.getLong(2),rs.getString(3),rs.getString(4),rs.getLong(5)):null,
                request.collateralId(),advisorScope?1:0,actorId);
        if(collateral==null) throw notFound("COLLATERAL_NOT_FOUND","La garantie est introuvable dans votre périmètre.");
        if(!"SOLDE".equals(collateral.creditStatus())) throw conflict("CREDIT_NOT_SETTLED","Une mainlevée requiert un crédit soldé.");
        Integer active=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.collaterals WHERE id=? AND status_code=N'ACTIVE'",Integer.class,collateral.id());
        if(active==null||active==0) throw conflict("COLLATERAL_NOT_ACTIVE","La garantie n'est pas active.");
        Long existing=jdbc.query("SELECT TOP(1) id FROM dbo.release_requests WITH(UPDLOCK,HOLDLOCK) WHERE collateral_id=? AND status_code IN(N'EN_ATTENTE',N'VALIDEE') ORDER BY id",rs->rs.next()?rs.getLong(1):null,collateral.id());
        if(existing!=null) return releaseById(existing);
        String reference="REL-"+UUID.randomUUID().toString().replace("-","").substring(0,16).toUpperCase();
        Long id=jdbc.queryForObject("INSERT dbo.release_requests(reference,collateral_id,requested_by_user_id,reason) OUTPUT INSERTED.id VALUES(?,?,?,?)",Long.class,reference,collateral.id(),actorId,request.reason().trim());
        audit.recordAdministrative(actorId,"RELEASE_REQUESTED","RELEASE_REQUEST",reference,"{\"creditReference\":\""+safeJson(collateral.creditReference())+"\"}");
        return releaseById(id);
    }

    @Transactional(readOnly=true)
    public List<ReleaseDto> releases(long actorId,boolean advisorScope) {
        require(actorId,"UC-050");
        List<Long> ids=jdbc.query("SELECT r.id FROM dbo.release_requests r JOIN dbo.collaterals col ON col.id=r.collateral_id JOIN dbo.credits c ON c.id=col.credit_id JOIN dbo.credit_applications a ON a.id=c.application_id WHERE (?=0 OR a.created_by_user_id=?) ORDER BY r.created_at DESC,r.id DESC",
                (rs,n)->rs.getLong(1),advisorScope?1:0,actorId);
        return ids.stream().map(this::releaseById).toList();
    }

    @Transactional
    public ReleaseDto decideRelease(long actorId,String reference,boolean approve,ReleaseDecisionRequest request) {
        String permission=approve?"UC-051":"UC-052"; require(actorId,permission);
        ReleaseRow row=lockRelease(reference);
        if(!"EN_ATTENTE".equals(row.status())) throw conflict("RELEASE_NOT_PENDING","La demande de mainlevée n'est plus en attente.");
        if(row.requestedBy()==actorId) throw new DossierException(HttpStatus.FORBIDDEN,"SELF_APPROVAL_FORBIDDEN","Le demandeur ne peut pas décider sa propre mainlevée.");
        OffsetDateTime at=now(); String status=approve?"VALIDEE":"REFUSEE";
        int changed=jdbc.update("UPDATE dbo.release_requests SET status_code=?,decided_by_user_id=?,decided_at=?,reason=? WHERE id=? AND status_code=N'EN_ATTENTE'",status,actorId,at,request.reason().trim(),row.id());
        if(changed!=1) throw conflict("RELEASE_CHANGED","La demande a changé; rechargez les données puis réessayez.");
        audit.recordAdministrative(actorId,approve?"RELEASE_APPROVED":"RELEASE_REFUSED","RELEASE_REQUEST",reference,"{\"reason\":\""+safeJson(request.reason().trim())+"\"}");
        return releaseById(row.id());
    }

    @Transactional
    public ReleaseDto deliverRelease(long actorId,String reference) {
        require(actorId,"UC-053"); ReleaseRow row=lockRelease(reference);
        if(!"VALIDEE".equals(row.status())) throw conflict("RELEASE_NOT_APPROVED","Seule une demande validée peut être délivrée.");
        CollateralRow collateral=jdbc.query("SELECT col.id,col.credit_id,c.reference,c.status_code,a.created_by_user_id FROM dbo.collaterals col WITH (UPDLOCK,ROWLOCK) JOIN dbo.credits c ON c.id=col.credit_id JOIN dbo.credit_applications a ON a.id=c.application_id WHERE col.id=?",
                rs->rs.next()?new CollateralRow(rs.getLong(1),rs.getLong(2),rs.getString(3),rs.getString(4),rs.getLong(5)):null,row.collateralId());
        if(collateral==null||!"SOLDE".equals(collateral.creditStatus())) throw conflict("CREDIT_NOT_SETTLED","Le crédit associé n'est plus soldé.");
        OffsetDateTime at=now();
        byte[] content=pdf.generate("CERTIFICAT DE MAINLEVEE — DEMONSTRATION PFE",List.of("Document de démonstration sans valeur officielle.","Référence: "+reference,"Crédit: "+collateral.creditReference(),"Émis le: "+at));
        var stored=storage.store(new VerifiedUpload("mainlevee-"+reference+".pdf","application/pdf",content)); storedFiles.saveAndFlush(stored.metadata());
        int changed=jdbc.update("UPDATE dbo.release_requests SET status_code=N'DELIVREE',certificate_file_id=?,delivered_at=? WHERE id=? AND status_code=N'VALIDEE'",stored.metadata().getId(),at,row.id());
        if(changed!=1) throw conflict("RELEASE_CHANGED","La demande a changé; rechargez les données puis réessayez.");
        jdbc.update("UPDATE dbo.collaterals SET status_code=N'LIBEREE' WHERE id=? AND status_code=N'ACTIVE'",row.collateralId());
        audit.recordAdministrative(actorId,"RELEASE_DELIVERED","RELEASE_REQUEST",reference,"{\"creditReference\":\""+safeJson(collateral.creditReference())+"\"}");
        return releaseById(row.id());
    }

    @Transactional
    public ReleaseDto recordExternalRadiation(long actorId,String reference,String radiationReference,LocalDate radiationDate,MultipartFile evidence) {
        require(actorId,"UC-078");
        if(radiationReference==null||radiationReference.isBlank()||radiationReference.length()>150||radiationDate==null||evidence==null||evidence.isEmpty()) throw bad("RADIATION_DETAILS_REQUIRED","La référence, la date et le justificatif de radiation sont obligatoires.");
        ReleaseRow row=lockRelease(reference);
        if(!"DELIVREE".equals(row.status())) throw conflict("RELEASE_CERTIFICATE_REQUIRED","La radiation externe ne peut être suivie qu'après émission du certificat.");
        if("CONFIRMEE".equals(jdbc.queryForObject("SELECT radiation_status FROM dbo.release_requests WHERE id=?",String.class,row.id()))) throw conflict("RADIATION_ALREADY_RECORDED","Une radiation est déjà enregistrée.");
        try {
            VerifiedUpload verified=uploadValidator.validate(evidence.getOriginalFilename(),evidence.getBytes());
            var stored=storage.store(verified); storedFiles.saveAndFlush(stored.metadata());
            int changed=jdbc.update("UPDATE dbo.release_requests SET radiation_status=N'CONFIRMEE',radiation_reference=?,radiation_on=?,radiation_proof_file_id=? WHERE id=? AND status_code=N'DELIVREE' AND radiation_status<>N'CONFIRMEE'",radiationReference.trim(),radiationDate,stored.metadata().getId(),row.id());
            if(changed!=1) throw conflict("RADIATION_CHANGED","Le suivi de radiation a changé; rechargez les données.");
        } catch(java.io.IOException ex) { throw bad("RADIATION_PROOF_INVALID","Le justificatif de radiation n'a pas pu être lu."); }
        audit.recordAdministrative(actorId,"EXTERNAL_GUARANTEE_RADIATION_RECORDED","RELEASE_REQUEST",reference,"{\"radiationDate\":\""+radiationDate+"\"}");
        return releaseById(row.id());
    }

    @Transactional(readOnly=true)
    public Download releaseCertificate(long actorId,String reference,boolean advisorScope) {
        require(actorId,"UC-072");
        return jdbc.query("SELECT sf.id FROM dbo.release_requests r JOIN dbo.collaterals col ON col.id=r.collateral_id JOIN dbo.credits c ON c.id=col.credit_id JOIN dbo.credit_applications a ON a.id=c.application_id JOIN dbo.stored_files sf ON sf.id=r.certificate_file_id WHERE r.reference=? AND r.status_code=N'DELIVREE' AND (?=0 OR a.created_by_user_id=?)",
                rs->{if(!rs.next()) throw notFound("RELEASE_CERTIFICATE_NOT_FOUND","Le certificat est introuvable dans votre périmètre."); UUID fileId=UUID.fromString(rs.getString(1)); var file=storedFiles.findById(fileId).orElseThrow(()->notFound("RELEASE_CERTIFICATE_NOT_FOUND","Le certificat est indisponible.")); return new Download(file.getOriginalName(),storage.read(file));},reference,advisorScope?1:0,actorId);
    }

    @Transactional(readOnly=true)
    public List<InsuranceRateDto> insuranceRates(long actorId) {
        require(actorId,"UC-070");
        return jdbc.query("SELECT insurance_type,display_name,annual_premium_rate,active,row_version FROM dbo.credit_insurance_rate_catalog ORDER BY insurance_type",
                (rs,n)->new InsuranceRateDto(rs.getString(1),rs.getString(2),rs.getBigDecimal(3),rs.getBoolean(4),Base64.getEncoder().encodeToString(rs.getBytes(5))));
    }

    @Transactional(readOnly=true)
    public List<InsuranceCreditOptionDto> insuranceCreditOptions(long actorId, boolean advisorScope) {
        require(actorId,"UC-071");
        return jdbc.query("SELECT c.reference,a.reference,CONCAT(cl.first_name,N' ',cl.last_name),c.outstanding_principal,c.currency_code "
                + "FROM dbo.credits c JOIN dbo.credit_applications a ON a.id=c.application_id JOIN dbo.clients cl ON cl.id=a.client_id "
                + "WHERE c.status_code=N'ACTIF' AND (?=0 OR a.created_by_user_id=?) ORDER BY c.reference",
                (rs,n)->new InsuranceCreditOptionDto(rs.getString(1),rs.getString(2),rs.getString(3),rs.getBigDecimal(4),rs.getString(5).trim()),
                advisorScope?1:0,actorId);
    }

    @Transactional(readOnly=true)
    public List<InsuranceTypeOptionDto> activeInsuranceTypes(long actorId) {
        require(actorId,"UC-071");
        return jdbc.query("SELECT insurance_type,display_name,annual_premium_rate FROM dbo.credit_insurance_rate_catalog WHERE active=1 ORDER BY display_name",
                (rs,n)->new InsuranceTypeOptionDto(rs.getString(1),rs.getString(2),rs.getBigDecimal(3)));
    }

    @Transactional(readOnly=true)
    public List<ConsentDocumentOptionDto> insuranceConsentDocuments(long actorId, boolean advisorScope, String reference) {
        require(actorId,"UC-071"); InsuranceRow insurance=lockInsurance(reference,actorId,advisorScope);
        if (insurance.consentFileId() == null) return List.of();
        return jdbc.query("SELECT sf.id,sf.original_name,N'CONSENTEMENT_ASSURANCE',CONVERT(varchar(40),sf.created_at,127) "
                + "FROM dbo.stored_files sf WHERE sf.id=? AND sf.scan_status=N'READY'",
                (rs,n)->new ConsentDocumentOptionDto(UUID.fromString(rs.getString(1)),rs.getString(2),rs.getString(3),parseOffset(rs.getString(4))),insurance.consentFileId());
    }

    @Transactional
    public ConsentDocumentOptionDto uploadInsuranceConsent(long actorId, boolean advisorScope, String reference, MultipartFile multipart) {
        require(actorId,"UC-055");
        InsuranceRow insurance=lockInsurance(reference,actorId,advisorScope);
        if (!"PROPOSEE".equals(insurance.status())) throw conflict("INSURANCE_NOT_PROPOSED","Le consentement ne peut être rattaché qu’à une proposition d’assurance.");
        if (multipart == null || multipart.isEmpty()) throw bad("INSURANCE_CONSENT_REQUIRED","Le consentement signé est obligatoire.");
        if (multipart.getSize() > UploadContentValidator.MAX_BYTES) throw new DossierException(HttpStatus.PAYLOAD_TOO_LARGE,"FILE_TOO_LARGE","Le fichier dépasse la taille maximale de 5 Mio.");
        VerifiedUpload verified;
        try { verified=uploadValidator.validate(multipart.getOriginalFilename(),multipart.getBytes()); }
        catch (java.io.IOException ex) { throw new DossierException(HttpStatus.BAD_REQUEST,"FILE_READ_FAILED","Le fichier de consentement n’a pas pu être lu."); }
        PrivateFileStorage.StoredContent stored=storage.store(verified);
        storedFiles.saveAndFlush(stored.metadata());
        int updated=jdbc.update("UPDATE dbo.credit_insurances SET consent_file_id=? WHERE id=? AND status_code=N'PROPOSEE'",stored.metadata().getId(),insurance.id());
        if (updated != 1) throw conflict("INSURANCE_CHANGED","La proposition a changé; rechargez les données puis réessayez.");
        audit.recordAdministrative(actorId,"INSURANCE_CONSENT_UPLOADED","CREDIT_INSURANCE",reference,"{\"documentType\":\"INSURANCE_CONSENT\"}");
        return new ConsentDocumentOptionDto(stored.metadata().getId(),stored.metadata().getOriginalName(),"CONSENTEMENT_ASSURANCE",stored.metadata().getCreatedAt());
    }

    @Transactional
    public InsuranceRateDto configureInsuranceRate(long actorId,String type,String ifMatch,UpdateInsuranceRateRequest request) {
        require(actorId,"UC-070"); String normalized=type.trim().toUpperCase(java.util.Locale.ROOT);
        if(!normalized.matches("[A-Z0-9_-]{2,50}")) throw bad("INVALID_INSURANCE_TYPE","Le code d'assurance est invalide.");
        BigDecimal rate=moneyRate(request.annualPremiumRate());
        RateRow current=jdbc.query("SELECT display_name,annual_premium_rate,active,row_version FROM dbo.credit_insurance_rate_catalog WITH (UPDLOCK,ROWLOCK) WHERE insurance_type=?",
                rs->rs.next()?new RateRow(rs.getString(1),rs.getBigDecimal(2),rs.getBoolean(3),rs.getBytes(4)):null,normalized);
        String auditAction="INSURANCE_RATE_UPDATED";
        if(current==null) {
            if(ifMatch!=null&&!ifMatch.isBlank()) throw conflict("INSURANCE_RATE_CHANGED","Le taux indiqué n'existe plus.");
            jdbc.update("INSERT dbo.credit_insurance_rate_catalog(insurance_type,display_name,annual_premium_rate,active,changed_by_user_id) VALUES(?,?,?,?,?)",normalized,request.displayName().trim(),rate,request.active(),actorId);
            auditAction="INSURANCE_RATE_CREATED";
        } else {
            if(ifMatch==null||ifMatch.isBlank()) throw bad("IF_MATCH_REQUIRED","La version du taux est obligatoire pour sa modification.");
            byte[] expected=parseVersion(ifMatch); if(!MessageDigest.isEqual(expected,current.version())) throw conflict("INSURANCE_RATE_CHANGED","Le taux a été modifié par un autre administrateur.");
            int changed=jdbc.update("UPDATE dbo.credit_insurance_rate_catalog SET display_name=?,annual_premium_rate=?,active=?,changed_by_user_id=?,changed_at=? WHERE insurance_type=? AND row_version=?",
                    request.displayName().trim(),rate,request.active(),actorId,now(),normalized,expected);
            if(changed!=1) throw conflict("INSURANCE_RATE_CHANGED","Le taux a été modifié par un autre administrateur.");
        }
        if(current!=null&&current.active()!=request.active()) auditAction=request.active()?"INSURANCE_RATE_REACTIVATED":"INSURANCE_RATE_DEACTIVATED";
        audit.recordAdministrative(actorId,auditAction,"INSURANCE_RATE",normalized,"{\"rate\":"+rate.toPlainString()+",\"active\":"+request.active()+"}");
        return insuranceRateByType(normalized);
    }

    @Transactional
    public DeleteInsuranceRateResultDto deleteInsuranceRate(long actorId,String type,String ifMatch) {
        require(actorId,"UC-070");
        String normalized=type.trim().toUpperCase(java.util.Locale.ROOT);
        if(!normalized.matches("[A-Z0-9_-]{2,50}")) throw bad("INVALID_INSURANCE_TYPE","Le code d'assurance est invalide.");
        if(ifMatch==null||ifMatch.isBlank()) throw bad("IF_MATCH_REQUIRED","La version du taux est obligatoire pour sa suppression.");
        RateRow current=jdbc.query("SELECT display_name,annual_premium_rate,active,row_version FROM dbo.credit_insurance_rate_catalog WITH (UPDLOCK,HOLDLOCK) WHERE insurance_type=?",
                rs->rs.next()?new RateRow(rs.getString(1),rs.getBigDecimal(2),rs.getBoolean(3),rs.getBytes(4)):null,normalized);
        if(current==null) throw notFound("INSURANCE_RATE_NOT_FOUND","Le taux d'assurance est introuvable.");
        byte[] expected=parseVersion(ifMatch);
        if(!MessageDigest.isEqual(expected,current.version())) throw conflict("INSURANCE_RATE_CHANGED","Le taux a été modifié par un autre administrateur.");
        Boolean used=jdbc.queryForObject("SELECT CONVERT(bit,CASE WHEN EXISTS(SELECT 1 FROM dbo.credit_insurances WHERE insurance_type=?) THEN 1 ELSE 0 END)",Boolean.class,normalized);
        if(!canPhysicallyDeleteInsuranceRate(Boolean.TRUE.equals(used))) {
            String reason="Ce taux est utilisé par au moins une assurance. La suppression est interdite; vous pouvez le désactiver. L'historique et les contrats seront conservés.";
            audit.recordAdministrative(actorId,"INSURANCE_RATE_DELETE_BLOCKED","INSURANCE_RATE",normalized,
                    "{\"used\":true}");
            return new DeleteInsuranceRateResultDto(false,true,reason);
        }
        int deleted=jdbc.update("DELETE FROM dbo.credit_insurance_rate_catalog WHERE insurance_type=? AND row_version=?",normalized,expected);
        if(deleted!=1) throw conflict("INSURANCE_RATE_CHANGED","Le taux a changé; rechargez le catalogue puis réessayez.");
        audit.recordAdministrative(actorId,"INSURANCE_RATE_DELETED","INSURANCE_RATE",normalized,"{\"active\":"+current.active()+"}");
        return new DeleteInsuranceRateResultDto(true,false,"Le taux a été supprimé.");
    }

    @Transactional
    public InsuranceDto proposeInsurance(long actorId,boolean advisorScope,InsuranceProposalRequest request) {
        require(actorId,"UC-054"); CreditRow credit=lockCredit(request.creditReference(),actorId,advisorScope);
        if(!"ACTIF".equals(credit.status())) throw conflict("CREDIT_NOT_ACTIVE","Une assurance post-octroi requiert un crédit actif.");
        RateRow rate=jdbc.query("SELECT display_name,annual_premium_rate,active,row_version FROM dbo.credit_insurance_rate_catalog WITH (UPDLOCK,HOLDLOCK) WHERE insurance_type=?",rs->rs.next()?new RateRow(rs.getString(1),rs.getBigDecimal(2),rs.getBoolean(3),rs.getBytes(4)):null,request.insuranceType().trim().toUpperCase(java.util.Locale.ROOT));
        if(rate==null||!rate.active()) throw conflict("INSURANCE_RATE_NOT_CONFIGURED","Aucun taux d'assurance actif n'est configuré pour ce type.");
        BigDecimal capital=money(request.insuredCapital());
        BigDecimal monthly=monthlyInsurancePremium(capital,rate.rate());
        String reference="INS-"+UUID.randomUUID().toString().replace("-","").substring(0,16).toUpperCase();
        Long id=jdbc.queryForObject("INSERT dbo.credit_insurances(reference,application_id,credit_id,insurance_type,insured_capital,premium_rate,monthly_premium,status_code) OUTPUT INSERTED.id VALUES(?,?,?,?,?,?,?,N'PROPOSEE')",
                Long.class,reference,credit.applicationId(),credit.id(),request.insuranceType().trim().toUpperCase(java.util.Locale.ROOT),capital,rate.rate(),monthly);
        audit.recordAdministrative(actorId,"INSURANCE_PROPOSED","CREDIT_INSURANCE",reference,"{\"annualRate\":"+rate.rate().toPlainString()+",\"monthlyPremium\":"+monthly.toPlainString()+"}");
        return insuranceById(id);
    }

    @Transactional(readOnly=true)
    public List<InsuranceDto> insurances(long actorId,boolean advisorScope) {
        require(actorId,"UC-071"); List<Long> ids=jdbc.query("SELECT ci.id FROM dbo.credit_insurances ci JOIN dbo.credit_applications a ON a.id=ci.application_id WHERE (?=0 OR a.created_by_user_id=?) ORDER BY ci.id DESC",(rs,n)->rs.getLong(1),advisorScope?1:0,actorId);
        return ids.stream().map(this::insuranceById).toList();
    }

    @Transactional
    public InsuranceDto subscribeInsurance(long actorId,boolean advisorScope,String reference,InsuranceSubscribeRequest request) {
        require(actorId,"UC-055"); InsuranceRow row=lockInsurance(reference,actorId,advisorScope);
        if(!"PROPOSEE".equals(row.status())) throw conflict("INSURANCE_NOT_PROPOSED","Seule une assurance proposée peut être souscrite.");
        Boolean consent=jdbc.queryForObject("SELECT CASE WHEN EXISTS(SELECT 1 FROM dbo.stored_files sf JOIN dbo.credit_insurances ci ON ci.consent_file_id=sf.id WHERE ci.id=? AND ci.application_id=? AND sf.id=? AND sf.scan_status=N'READY') THEN 1 ELSE 0 END",Boolean.class,row.id(),row.applicationId(),request.consentFileId());
        if(!Boolean.TRUE.equals(consent)) throw conflict("INSURANCE_CONSENT_REQUIRED","Le consentement doit être versé dans les pièces du dossier lié.");
        int changed=jdbc.update("UPDATE dbo.credit_insurances SET status_code=N'SOUSCRITE',consent_file_id=?,subscribed_at=? WHERE id=? AND status_code=N'PROPOSEE'",request.consentFileId(),now(),row.id());
        if(changed!=1) throw conflict("INSURANCE_CHANGED","L'assurance a changé; rechargez les données puis réessayez.");
        audit.recordAdministrative(actorId,"INSURANCE_SUBSCRIBED","CREDIT_INSURANCE",reference,"{\"consentRecorded\":true}"); return insuranceById(row.id());
    }

    @Transactional
    public InsuranceDto activateInsurance(long actorId,String reference) {
        require(actorId,"UC-056"); InsuranceRow row=lockInsurance(reference,actorId,false);
        if(!"SOUSCRITE".equals(row.status())) throw conflict("INSURANCE_NOT_SUBSCRIBED","L'assurance doit être souscrite avant activation.");
        if(row.creditId()==null||!"ACTIF".equals(row.creditStatus())) throw conflict("INSURANCE_CREDIT_REQUIRED","Un crédit actif est requis pour l'assurance.");
        int changed=jdbc.update("UPDATE dbo.credit_insurances SET status_code=N'ACTIVE',effective_on=? WHERE id=? AND status_code=N'SOUSCRITE'",LocalDate.now(ZoneOffset.UTC),row.id());
        if(changed!=1) throw conflict("INSURANCE_CHANGED","L'assurance a changé; rechargez les données puis réessayez.");
        audit.recordAdministrative(actorId,"INSURANCE_ACTIVATED","CREDIT_INSURANCE",reference,"{}"); return insuranceById(row.id());
    }

    @Transactional
    public InsuranceDto cancelInsurance(long actorId,String reference,InsuranceCancelRequest request) {
        require(actorId,"UC-057"); InsuranceRow row=lockInsurance(reference,actorId,false);
        if(!"ACTIVE".equals(row.status())) throw conflict("INSURANCE_NOT_ACTIVE","Seule une assurance active peut être résiliée.");
        jdbc.update("UPDATE dbo.credit_insurances SET status_code=N'RESILIEE' WHERE id=? AND status_code=N'ACTIVE'",row.id());
        audit.recordAdministrative(actorId,"INSURANCE_CANCELLED","CREDIT_INSURANCE",reference,"{\"reason\":\""+safeJson(request.reason().trim())+"\"}"); return insuranceById(row.id());
    }

    @Transactional(readOnly=true)
    public TopUpSimulationDto simulateTopUp(long actorId,boolean advisorScope,String creditReference,TopUpSimulationRequest request) {
        require(actorId,"UC-045"); CreditRow credit=lockCredit(creditReference,actorId,advisorScope);
        if(!"ACTIF".equals(credit.status())) throw conflict("CREDIT_NOT_ACTIVE","La recharge requiert un crédit actif.");
        List<RepaymentAllocationRequest> allocations=normalizeAllocations(request.settlementAllocations());
        BigDecimal settlement=validateSettlementAllocations(credit,allocations,true);
        BigDecimal financing=money(request.newFinancingAmount()); BigDecimal fees=money(request.feesAmount()), insurance=money(request.insuranceAmount());
        BigDecimal net=financing.subtract(settlement).subtract(fees).subtract(insurance);
        if(net.signum()<0) throw new DossierException(HttpStatus.UNPROCESSABLE_ENTITY,"TOP_UP_NET_NEGATIVE","Le financement ne couvre pas le solde explicite, les frais et l'assurance.");
        return new TopUpSimulationDto(financing,settlement,fees,insurance,net,"MAD");
    }

    @Transactional
    public TopUpDto requestTopUp(long actorId,boolean advisorScope,CreateTopUpRequest request) {
        require(actorId,"UC-046"); CreditRow credit=lockCredit(request.creditReference(),actorId,advisorScope);
        if(!"ACTIF".equals(credit.status())) throw conflict("CREDIT_NOT_ACTIVE","La recharge requiert un crédit actif.");
        List<RepaymentAllocationRequest> allocations=normalizeAllocations(request.settlementAllocations());
        BigDecimal settlement=validateSettlementAllocations(credit,allocations,true);
        BigDecimal financing=money(request.newFinancingAmount()),fees=money(request.feesAmount()),insurance=money(request.insuranceAmount());
        if(financing.subtract(settlement).subtract(fees).subtract(insurance).signum()<0) throw new DossierException(HttpStatus.UNPROCESSABLE_ENTITY,"TOP_UP_NET_NEGATIVE","Le financement net ne peut pas être négatif.");
        ApplicationLink app=jdbc.query("SELECT id,client_id,created_by_user_id,requested_amount FROM dbo.credit_applications WHERE reference=?",rs->rs.next()?new ApplicationLink(rs.getLong(1),rs.getLong(2),rs.getLong(3),rs.getBigDecimal(4)):null,request.newApplicationReference().trim());
        if(app==null) throw notFound("NEW_APPLICATION_NOT_FOUND","Le nouveau dossier est introuvable.");
        if(advisorScope&&app.creatorId()!=actorId) throw notFound("NEW_APPLICATION_NOT_FOUND","Le nouveau dossier est introuvable dans votre périmètre.");
        Long oldClient=jdbc.queryForObject("SELECT client_id FROM dbo.credit_applications WHERE id=?",Long.class,credit.applicationId());
        if(oldClient==null||oldClient.longValue()!=app.clientId()) throw conflict("TOP_UP_CLIENT_MISMATCH","Le nouveau dossier doit concerner le même client.");
        if(app.requestedAmount().compareTo(financing)!=0) throw conflict("TOP_UP_AMOUNT_MISMATCH","Le montant doit correspondre au financement demandé dans le nouveau dossier.");
        Integer pending=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.top_up_requests WITH (UPDLOCK,HOLDLOCK) WHERE existing_credit_id=? AND status_code=N'EN_ATTENTE'",Integer.class,credit.id());
        if(pending!=null&&pending>0) throw conflict("TOP_UP_ALREADY_PENDING","Une recharge est déjà en attente pour ce crédit.");
        String reference="TOP-"+UUID.randomUUID().toString().replace("-","").substring(0,16).toUpperCase(java.util.Locale.ROOT);
        Long id=jdbc.queryForObject("INSERT dbo.top_up_requests(reference,existing_credit_id,new_application_id,requested_by_user_id,outstanding_balance_snapshot,new_financing_amount,fees_amount,insurance_amount) OUTPUT INSERTED.id VALUES(?,?,?,?,?,?,?,?)",Long.class,reference,credit.id(),app.id(),actorId,credit.outstanding(),financing,fees,insurance);
        for(RepaymentAllocationRequest a:allocations) { InstallmentRow row=lockInstallments(credit.id()).stream().filter(i->i.number()==a.installmentNumber()).findFirst().orElseThrow(); jdbc.update("INSERT dbo.top_up_settlement_allocations(top_up_request_id,installment_id,credit_id,principal_amount,interest_amount) VALUES(?,?,?,?,?)",id,row.id(),credit.id(),money(a.principalAmount()),money(a.interestAmount())); }
        audit.recordAdministrative(actorId,"TOP_UP_REQUESTED","TOP_UP",reference,"{\"settlementAmount\":"+settlement.toPlainString()+",\"newFinancingAmount\":"+financing.toPlainString()+"}");
        return topUpById(id);
    }

    @Transactional(readOnly=true)
    public List<TopUpDto> topUps(long actorId,boolean advisorScope) {
        require(actorId,"UC-046"); List<Long> ids=jdbc.query("SELECT t.id FROM dbo.top_up_requests t JOIN dbo.credit_applications a ON a.id=t.new_application_id WHERE (?=0 OR a.created_by_user_id=?) ORDER BY t.created_at DESC,t.id DESC",(rs,n)->rs.getLong(1),advisorScope?1:0,actorId); return ids.stream().map(this::topUpById).toList();
    }

    @Transactional
    public TopUpDto decideTopUp(long actorId,String reference,boolean approve,String reason) {
        String permission=approve?"UC-047":"UC-048"; UserEntity actor=require(actorId,permission); TopUpRow row=lockTopUp(reference);
        if(!"EN_ATTENTE".equals(row.status())) throw conflict("TOP_UP_NOT_PENDING","La demande de recharge n'est plus en attente.");
        if(row.requesterId()==actorId) throw new DossierException(HttpStatus.FORBIDDEN,"SELF_APPROVAL_FORBIDDEN","Le demandeur ne peut pas décider sa propre recharge.");
        if(approve) {
            String appStatus=jdbc.queryForObject("SELECT status_code FROM dbo.credit_applications WHERE id=?",String.class,row.newApplicationId());
            if(!"SIGNE".equals(appStatus)) throw conflict("TOP_UP_SIGNATURES_REQUIRED","Le nouveau dossier doit avoir ses trois signatures avant validation.");
            var authorization=financialAuthorizations.findEffectiveForRole(actor.getRole().getRoleCode(),now()).orElse(null);
            if(authorization==null||!authorization.isCanValidate()||row.financing().compareTo(authorization.getMinAmount())<0||row.financing().compareTo(authorization.getMaxAmount())>0) throw new DossierException(HttpStatus.FORBIDDEN,"FINANCIAL_AUTHORIZATION_REQUIRED","L'habilitation financière effective ne couvre pas ce montant.");
            CreditRow credit=lockCredit(row.creditReference(),actorId,false);
            if(credit.outstanding().compareTo(row.outstandingSnapshot())!=0) throw conflict("TOP_UP_BALANCE_CHANGED","Le solde a changé; une nouvelle simulation est requise.");
            validateStoredSettlement(row,credit);
        }
        OffsetDateTime at=now(); String status=approve?"VALIDEE":"REFUSEE";
        int changed=jdbc.update("UPDATE dbo.top_up_requests SET status_code=?,decided_by_user_id=?,decided_at=? WHERE id=? AND status_code=N'EN_ATTENTE'",status,actorId,at,row.id());
        if(changed!=1) throw conflict("TOP_UP_CHANGED","La demande a été modifiée; rechargez puis réessayez.");
        audit.recordAdministrative(actorId,approve?"TOP_UP_APPROVED":"TOP_UP_REFUSED","TOP_UP",reference,"{\"reason\":\""+safeJson(reason==null?"":reason.trim())+"\"}"); return topUpById(row.id());
    }

    @Transactional
    public CreditDto executeTopUp(long actorId,String reference) {
        require(actorId,"UC-049"); TopUpRow row=lockTopUp(reference);
        if(!"VALIDEE".equals(row.status())) throw conflict("TOP_UP_NOT_APPROVED","La recharge doit être validée avant exécution.");
        CreditRow old=lockCredit(row.creditReference(),actorId,false);
        if(!"ACTIF".equals(old.status())||old.outstanding().compareTo(row.outstandingSnapshot())!=0) throw conflict("TOP_UP_BALANCE_CHANGED","Le solde de l'ancien crédit a changé.");
        validateStoredSettlement(row,old);
        int existing=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credits WHERE application_id=?",Integer.class,row.newApplicationId());
        if(existing>0) throw conflict("TOP_UP_ALREADY_EXECUTED","Un crédit existe déjà pour le nouveau dossier.");
        // Settlement and new financing are committed together. The ordinary lifecycle owns contract/signature/schedule rules.
        String paymentRef="TOPUP-"+row.reference(); List<RepaymentAllocationRequest> allocations=storedAllocations(row.id());
        Long paymentId=jdbc.queryForObject("INSERT dbo.repayments(credit_id,payment_reference,amount,paid_at,payment_mode,recorded_by_user_id) OUTPUT INSERTED.id VALUES(?,?,?,?,N'RECHARGE_SIMULATION',?)",Long.class,old.id(),paymentRef,row.outstandingSnapshot().add(storedInterest(allocations)),now(),actorId);
        Map<Integer,InstallmentRow> installments=lockInstallments(old.id()).stream().collect(Collectors.toMap(InstallmentRow::number,Function.identity()));
        Map<Integer,RepaymentAllocationRequest> byNumber=allocations.stream().collect(Collectors.toMap(RepaymentAllocationRequest::installmentNumber,Function.identity()));
        for(InstallmentRow installmentRow:installments.values()) { if(installmentRow.remainingPrincipal().signum()==0&&installmentRow.remainingInterest().signum()==0) continue; RepaymentAllocationRequest a=byNumber.get(installmentRow.number()); if(a==null||money(a.principalAmount()).compareTo(installmentRow.remainingPrincipal())!=0||money(a.interestAmount()).compareTo(installmentRow.remainingInterest())!=0) throw conflict("TOP_UP_ALLOCATIONS_INCOMPLETE","Les allocations explicites doivent régler intégralement chaque échéance restante."); }
        for(RepaymentAllocationRequest a:allocations) { InstallmentRow i=installments.get(a.installmentNumber()); jdbc.update("INSERT dbo.repayment_allocations(repayment_id,installment_id,credit_id,principal_amount,interest_amount) VALUES(?,?,?,?,?)",paymentId,i.id(),old.id(),money(a.principalAmount()),money(a.interestAmount())); jdbc.update("UPDATE dbo.installments SET status_code=N'PAYEE' WHERE id=? AND credit_id=?",i.id(),old.id()); jdbc.update("UPDATE dbo.delinquency_alerts SET status_code=N'REGULARISEE',regularized_at=? WHERE installment_id=? AND status_code=N'OUVERTE'",now(),i.id()); }
        int settled=jdbc.update("UPDATE dbo.credits SET outstanding_principal=0,status_code=N'SOLDE' WHERE id=? AND outstanding_principal=? AND status_code=N'ACTIF'",old.id(),old.outstanding());
        if(settled!=1) throw conflict("TOP_UP_OLD_CREDIT_CHANGED","L'ancien crédit a changé pendant l'opération.");
        jdbc.update("UPDATE dbo.credit_applications SET status_code=N'SOLDE',updated_at=? WHERE id=? AND status_code=N'MIS_EN_PLACE'",now(),old.applicationId());
        openAutomaticReleaseTracking(actorId,old.id());
        jdbc.update("INSERT dbo.application_status_history(application_id,actor_user_id,old_status,new_status,action_code) VALUES(?,?,N'MIS_EN_PLACE',N'SOLDE',N'TOP_UP_SETTLEMENT')",old.applicationId(),actorId);
        CreditDto newCredit=lifecycle.putInPlace(actorId,false,row.newApplicationReference(),"TOPUP-"+row.reference());
        int completed=jdbc.update("UPDATE dbo.top_up_requests SET status_code=N'EXECUTEE' WHERE id=? AND status_code=N'VALIDEE'",row.id());
        if(completed!=1) throw conflict("TOP_UP_CHANGED","La demande a changé pendant l'exécution.");
        audit.recordAdministrative(actorId,"TOP_UP_EXECUTED","TOP_UP",reference,"{\"oldCredit\":\""+safeJson(row.creditReference())+"\",\"newCredit\":\""+safeJson(newCredit.reference())+"\"}"); return newCredit;
    }

    private BigDecimal validateSettlementAllocations(CreditRow credit,List<RepaymentAllocationRequest> allocations,boolean requireFullPrincipal) {
        Map<Integer,InstallmentRow> rows=lockInstallments(credit.id()).stream().collect(Collectors.toMap(InstallmentRow::number,Function.identity())); BigDecimal principal=ZERO,interest=ZERO;
        for(RepaymentAllocationRequest a:allocations) { InstallmentRow row=rows.get(a.installmentNumber()); if(row==null) throw bad("INSTALLMENT_NOT_FOUND","Une échéance n'appartient pas au crédit."); BigDecimal p=money(a.principalAmount()),i=money(a.interestAmount()); if(p.signum()<0||i.signum()<0||p.compareTo(row.remainingPrincipal())>0||i.compareTo(row.remainingInterest())>0) throw conflict("SETTLEMENT_ALLOCATION_INVALID","Une allocation dépasse le solde restant de l'échéance."); principal=principal.add(p); interest=interest.add(i); }
        if(requireFullPrincipal&&principal.compareTo(credit.outstanding())!=0) throw conflict("SETTLEMENT_PRINCIPAL_MISMATCH","Les allocations explicites doivent solder exactement le capital restant."); return principal.add(interest);
    }
    private void validateStoredSettlement(TopUpRow request,CreditRow credit) { if(validateSettlementAllocations(credit,storedAllocations(request.id()),true).compareTo(request.outstandingSnapshot().add(storedInterest(storedAllocations(request.id()))))!=0) throw conflict("TOP_UP_ALLOCATIONS_CHANGED","Les allocations de règlement sont incohérentes."); }
    private List<RepaymentAllocationRequest> storedAllocations(long requestId) { return jdbc.query("SELECT i.installment_number,a.principal_amount,a.interest_amount FROM dbo.top_up_settlement_allocations a JOIN dbo.installments i ON i.id=a.installment_id WHERE a.top_up_request_id=? ORDER BY i.installment_number",(rs,n)->new RepaymentAllocationRequest(rs.getInt(1),rs.getBigDecimal(2),rs.getBigDecimal(3)),requestId); }
    private static BigDecimal storedInterest(List<RepaymentAllocationRequest> allocations) { return allocations.stream().map(a->money(a.interestAmount())).reduce(ZERO,BigDecimal::add); }
    private TopUpRow lockTopUp(String reference) { TopUpRow row=jdbc.query("SELECT t.id,t.reference,t.existing_credit_id,c.reference,t.new_application_id,a.reference,t.requested_by_user_id,t.decided_by_user_id,t.outstanding_balance_snapshot,t.new_financing_amount,t.fees_amount,t.insurance_amount,t.status_code,CONVERT(varchar(40),t.created_at,127),CONVERT(varchar(40),t.decided_at,127) FROM dbo.top_up_requests t WITH (UPDLOCK,ROWLOCK) JOIN dbo.credits c ON c.id=t.existing_credit_id JOIN dbo.credit_applications a ON a.id=t.new_application_id WHERE t.reference=?",rs->rs.next()?new TopUpRow(rs.getLong(1),rs.getString(2),rs.getLong(3),rs.getString(4),rs.getLong(5),rs.getString(6),rs.getLong(7),rs.getObject(8)==null?null:rs.getLong(8),rs.getBigDecimal(9),rs.getBigDecimal(10),rs.getBigDecimal(11),rs.getBigDecimal(12),rs.getString(13),parseOffset(rs.getString(14)),rs.getString(15)==null?null:parseOffset(rs.getString(15))):null,reference); if(row==null) throw notFound("TOP_UP_NOT_FOUND","Demande de recharge introuvable."); return row; }
    private TopUpDto topUpById(long id) {
        TopUpRow r=jdbc.query("SELECT t.id,t.reference,t.existing_credit_id,c.reference,t.new_application_id,a.reference,t.requested_by_user_id,t.decided_by_user_id,t.outstanding_balance_snapshot,t.new_financing_amount,t.fees_amount,t.insurance_amount,t.status_code,CONVERT(varchar(40),t.created_at,127),CONVERT(varchar(40),t.decided_at,127) FROM dbo.top_up_requests t JOIN dbo.credits c ON c.id=t.existing_credit_id JOIN dbo.credit_applications a ON a.id=t.new_application_id WHERE t.id=?",rs->rs.next()?new TopUpRow(rs.getLong(1),rs.getString(2),rs.getLong(3),rs.getString(4),rs.getLong(5),rs.getString(6),rs.getLong(7),rs.getObject(8)==null?null:rs.getLong(8),rs.getBigDecimal(9),rs.getBigDecimal(10),rs.getBigDecimal(11),rs.getBigDecimal(12),rs.getString(13),parseOffset(rs.getString(14)),rs.getString(15)==null?null:parseOffset(rs.getString(15))):null,id);
        if(r==null) throw notFound("TOP_UP_NOT_FOUND","Demande de recharge introuvable.");
        List<RepaymentAllocationRequest> allocs=jdbc.query("SELECT i.installment_number,a.principal_amount,a.interest_amount FROM dbo.top_up_settlement_allocations a JOIN dbo.installments i ON i.id=a.installment_id WHERE a.top_up_request_id=? ORDER BY i.installment_number",(rs,n)->new RepaymentAllocationRequest(rs.getInt(1),rs.getBigDecimal(2),rs.getBigDecimal(3)),id);
        return new TopUpDto(r.id(),r.reference(),r.creditReference(),r.newApplicationReference(),r.outstandingSnapshot(),r.financing(),r.fees(),r.insurance(),r.status(),r.requesterId(),r.deciderId(),r.createdAt(),r.decidedAt(),allocs);
    }

    private InsuranceRateDto insuranceRateByType(String type) {
        return jdbc.query("SELECT insurance_type,display_name,annual_premium_rate,active,row_version FROM dbo.credit_insurance_rate_catalog WHERE insurance_type=?",
                rs -> rs.next() ? new InsuranceRateDto(rs.getString(1),rs.getString(2),rs.getBigDecimal(3),rs.getBoolean(4),Base64.getEncoder().encodeToString(rs.getBytes(5))) : null,type);
    }
    private InsuranceDto insuranceById(long id) {
        return jdbc.query("SELECT ci.id,ci.reference,a.reference,c.reference,ci.insurance_type,ci.insured_capital,ci.premium_rate,ci.monthly_premium,ci.status_code,ci.insurer_name,CONVERT(varchar(40),ci.subscribed_at,127),CONVERT(varchar(10),ci.effective_on,23) FROM dbo.credit_insurances ci JOIN dbo.credit_applications a ON a.id=ci.application_id LEFT JOIN dbo.credits c ON c.id=ci.credit_id WHERE ci.id=?",
                rs -> { if(!rs.next()) throw notFound("INSURANCE_NOT_FOUND","Assurance introuvable."); return new InsuranceDto(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getString(4),rs.getString(5),rs.getBigDecimal(6),rs.getBigDecimal(7),rs.getBigDecimal(8),rs.getString(9),rs.getString(10),rs.getString(11)==null?null:parseOffset(rs.getString(11)),rs.getString(12)==null?null:java.time.LocalDate.parse(rs.getString(12))); },id);
    }
    private InsuranceRow lockInsurance(String reference,long actorId,boolean advisorScope) {
        InsuranceRow row=jdbc.query("SELECT ci.id,ci.application_id,ci.credit_id,ci.status_code,c.status_code,a.created_by_user_id,ci.consent_file_id FROM dbo.credit_insurances ci WITH (UPDLOCK,ROWLOCK) JOIN dbo.credit_applications a ON a.id=ci.application_id LEFT JOIN dbo.credits c ON c.id=ci.credit_id WHERE ci.reference=? AND (?=0 OR a.created_by_user_id=?)",
                rs->rs.next()?new InsuranceRow(rs.getLong(1),rs.getLong(2),rs.getObject(3)==null?null:rs.getLong(3),rs.getString(4),rs.getString(5),rs.getLong(6),rs.getObject(7)==null?null:UUID.fromString(rs.getString(7))):null,reference,advisorScope?1:0,actorId);
        if(row==null) throw notFound("INSURANCE_NOT_FOUND","Assurance introuvable dans votre périmètre."); return row;
    }
    private ReleaseRow lockRelease(String reference) {
        ReleaseRow row=jdbc.query("SELECT id,collateral_id,requested_by_user_id,status_code,reason,CONVERT(varchar(40),created_at,127),CONVERT(varchar(40),decided_at,127),certificate_file_id FROM dbo.release_requests WITH (UPDLOCK,ROWLOCK) WHERE reference=?",
                rs->rs.next()?new ReleaseRow(rs.getLong(1),rs.getLong(2),rs.getLong(3),rs.getString(4),rs.getString(5),parseOffset(rs.getString(6)),rs.getString(7)==null?null:parseOffset(rs.getString(7)),rs.getObject(8)!=null):null,reference);
        if(row==null) throw notFound("RELEASE_NOT_FOUND","Demande de mainlevée introuvable."); return row;
    }
    private ReleaseDto releaseById(long id) {
        return jdbc.query("SELECT r.id,r.reference,r.collateral_id,c.reference,r.status_code,r.reason,CONVERT(varchar(40),r.created_at,127),CONVERT(varchar(40),r.decided_at,127),CASE WHEN r.certificate_file_id IS NULL THEN 0 ELSE 1 END,CONVERT(varchar(40),r.delivered_at,127),r.trigger_source,r.radiation_status,r.radiation_reference,r.radiation_on,CONCAT(cl.first_name,N' ',cl.last_name),col.collateral_type,col.description,col.status_code FROM dbo.release_requests r JOIN dbo.collaterals col ON col.id=r.collateral_id JOIN dbo.credits c ON c.id=col.credit_id JOIN dbo.credit_applications a ON a.id=c.application_id JOIN dbo.clients cl ON cl.id=a.client_id WHERE r.id=?",
                rs->{if(!rs.next()) throw notFound("RELEASE_NOT_FOUND","Demande de mainlevée introuvable."); return new ReleaseDto(rs.getLong(1),rs.getString(2),rs.getLong(3),rs.getString(4),rs.getString(5),rs.getString(6),parseOffset(rs.getString(7)),rs.getString(8)==null?null:parseOffset(rs.getString(8)),rs.getBoolean(9),rs.getString(10)==null?null:parseOffset(rs.getString(10)),rs.getString(11),rs.getString(12),rs.getString(13),rs.getObject(14)==null?null:rs.getObject(14,LocalDate.class),rs.getString(15),rs.getString(16),rs.getString(17),rs.getString(18));},id);
    }
    private void openAutomaticReleaseTracking(long actorId,long creditId) {
        List<Long> collateralIds=jdbc.query("SELECT id FROM dbo.collaterals WHERE credit_id=? AND status_code=N'ACTIVE' ORDER BY id",(rs,n)->rs.getLong(1),creditId);
        for(Long collateralId:collateralIds) {
            Integer exists=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.release_requests WITH(UPDLOCK,HOLDLOCK) WHERE collateral_id=?",Integer.class,collateralId);
            if(exists!=null&&exists>0) continue; // A manually opened request is reused; never create a duplicate.
            String reference="REL-"+UUID.randomUUID().toString().replace("-","").substring(0,16).toUpperCase();
            jdbc.update("INSERT dbo.release_requests(reference,collateral_id,requested_by_user_id,reason,trigger_source) VALUES(?,?,?,N'Suivi ouvert automatiquement après clôture du crédit.',N'CLOTURE_SYSTEME')",reference,collateralId,actorId);
            audit.recordAdministrative(actorId,"RELEASE_TRACKING_OPENED_AFTER_SETTLEMENT","RELEASE_REQUEST",reference,"{\"creditId\":"+creditId+"}");
        }
    }
    static boolean canPhysicallyDeleteInsuranceRate(boolean usedByInsurance) {
        return !usedByInsurance;
    }
    private static BigDecimal moneyRate(BigDecimal rate) {
        if(rate==null||rate.signum()<0||rate.compareTo(new BigDecimal("999.999999"))>0) throw bad("INVALID_INSURANCE_RATE","Le taux annuel doit être positif ou nul et respecter la précision autorisée.");
        try { return rate.setScale(6,RoundingMode.UNNECESSARY); } catch(ArithmeticException e) { throw bad("INVALID_INSURANCE_RATE","Le taux annuel accepte au maximum six décimales."); }
    }
    static BigDecimal monthlyInsurancePremium(BigDecimal capital,BigDecimal annualRatePercent) {
        if(capital==null||capital.signum()<=0) throw bad("INVALID_INSURED_CAPITAL","Le capital assuré doit être positif.");
        return capital.multiply(moneyRate(annualRatePercent)).divide(new BigDecimal("1200"),2,RoundingMode.HALF_UP);
    }
    private static byte[] parseVersion(String version) {
        String value=version.trim(); if(value.startsWith("W/")) value=value.substring(2).trim();
        if(value.length()>=2&&value.startsWith("\"")&&value.endsWith("\"")) value=value.substring(1,value.length()-1);
        try { return Base64.getDecoder().decode(value); } catch(IllegalArgumentException e) { throw bad("INVALID_IF_MATCH","La version If-Match est invalide."); }
    }

    @Transactional(readOnly=true)
    public Download collectionNotice(long actorId, boolean advisorScope,long actionId) {
        require(actorId,"UC-043");
        return jdbc.query("SELECT sf.id,sf.original_name FROM dbo.collection_actions ca JOIN dbo.stored_files sf ON sf.id=ca.file_id JOIN dbo.delinquency_alerts d ON d.id=ca.alert_id JOIN dbo.installments i ON i.id=d.installment_id JOIN dbo.credits c ON c.id=i.credit_id JOIN dbo.credit_applications a ON a.id=c.application_id WHERE ca.id=? AND ca.action_type=N'MISE_EN_DEMEURE' AND (?=0 OR a.created_by_user_id=?)",
                rs->{if(!rs.next()) throw notFound("NOTICE_NOT_FOUND","Le brouillon est introuvable dans votre périmètre."); UUID id=UUID.fromString(rs.getString(1)); var f=storedFiles.findById(id).orElseThrow(()->notFound("NOTICE_NOT_FOUND","Le fichier est indisponible.")); return new Download(f.getOriginalName(),storage.read(f));},actionId,advisorScope?1:0,actorId);
    }

    private List<CollectionActionDto> collectionActions(long alertId) {
        return jdbc.query("SELECT id,action_type,reason,occurred_at FROM dbo.collection_actions WHERE alert_id=? ORDER BY occurred_at DESC,id DESC",
                (rs,n)->new CollectionActionDto(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getObject(4, OffsetDateTime.class)),alertId);
    }

    private boolean sameAllocations(long repaymentId,List<RepaymentAllocationRequest> expected) {
        List<RepaymentAllocationRequest> actual=jdbc.query("SELECT i.installment_number,x.principal_amount,x.interest_amount FROM dbo.repayment_allocations x JOIN dbo.installments i ON i.id=x.installment_id WHERE x.repayment_id=? ORDER BY i.installment_number",
                (rs,n)->new RepaymentAllocationRequest(rs.getInt(1),rs.getBigDecimal(2),rs.getBigDecimal(3)),repaymentId);
        return actual.equals(expected.stream().sorted(Comparator.comparing(RepaymentAllocationRequest::installmentNumber)).toList());
    }
    private RepaymentDto repaymentDto(long id,String credit,String reference,BigDecimal amount,List<RepaymentAllocationRequest> allocations) {
        OffsetDateTime paid=jdbc.queryForObject("SELECT CONVERT(varchar(40),paid_at,127) FROM dbo.repayments WHERE id=?",(rs,n)->parseOffset(rs.getString(1)),id);
        return new RepaymentDto(id,credit,reference,amount,paid,allocations);
    }
    private List<InstallmentRow> lockInstallments(long creditId) {
        return jdbc.query("SELECT i.id,i.credit_id,i.installment_number,i.due_date,i.principal_due,i.interest_due,"
                + "i.principal_due-COALESCE((SELECT SUM(x.principal_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0),"
                + "i.interest_due-COALESCE((SELECT SUM(x.interest_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0) "
                + "FROM dbo.installments i WITH (UPDLOCK,HOLDLOCK) WHERE i.credit_id=? ORDER BY i.installment_number",
                (rs,n)->new InstallmentRow(rs.getLong(1),rs.getLong(2),rs.getInt(3),rs.getDate(4).toLocalDate(),rs.getBigDecimal(5),rs.getBigDecimal(6),rs.getBigDecimal(7),rs.getBigDecimal(8)),creditId);
    }
    private CreditRow lockCredit(String reference,long actorId,boolean advisorScope) {
        CreditRow row=jdbc.query("SELECT c.id,c.application_id,a.created_by_user_id,c.outstanding_principal,c.status_code FROM dbo.credits c WITH (UPDLOCK,ROWLOCK) JOIN dbo.credit_applications a ON a.id=c.application_id WHERE c.reference=? AND (?=0 OR a.created_by_user_id=?)",
                rs->rs.next()?new CreditRow(rs.getLong(1),rs.getLong(2),rs.getLong(3),rs.getBigDecimal(4),rs.getString(5)):null,reference,advisorScope?1:0,actorId);
        if(row==null) throw notFound("CREDIT_NOT_FOUND","Le crédit est introuvable dans votre périmètre.");
        return row;
    }
    private CreditRow findCreditForSelection(String reference,long actorId,boolean advisorScope) {
        CreditRow row=jdbc.query("SELECT c.id,c.application_id,a.created_by_user_id,c.outstanding_principal,c.status_code FROM dbo.credits c JOIN dbo.credit_applications a ON a.id=c.application_id WHERE c.reference=? AND (?=0 OR a.created_by_user_id=?)",
                rs->rs.next()?new CreditRow(rs.getLong(1),rs.getLong(2),rs.getLong(3),rs.getBigDecimal(4),rs.getString(5)):null,reference,advisorScope?1:0,actorId);
        if(row==null) throw notFound("CREDIT_NOT_FOUND","Le crédit est introuvable dans votre périmètre.");
        return row;
    }
    private UserEntity require(long userId,String permission) {
        UserEntity user=users.findById(userId).orElseThrow(()->notFound("USER_NOT_FOUND","Utilisateur introuvable."));
        if (!user.isActive() || !user.getRole().isActive()) throw new DossierException(HttpStatus.FORBIDDEN,"ACCOUNT_INACTIVE","Le compte est inactif.");
        if (!permissions.forUser(user).contains(permission)) throw new DossierException(HttpStatus.FORBIDDEN,"PERMISSION_DENIED","Permission effective requise : "+permission+".");
        return user;
    }
    private static List<RepaymentAllocationRequest> normalizeAllocations(List<RepaymentAllocationRequest> values) {
        if(values==null||values.isEmpty()) throw bad("ALLOCATIONS_REQUIRED","Une affectation explicite à au moins une échéance est obligatoire.");
        List<RepaymentAllocationRequest> sorted=values.stream().sorted(Comparator.comparing(RepaymentAllocationRequest::installmentNumber)).toList();
        if(sorted.stream().map(RepaymentAllocationRequest::installmentNumber).distinct().count()!=sorted.size()) throw bad("DUPLICATE_INSTALLMENT_ALLOCATION","Une échéance ne peut apparaître qu'une fois par paiement.");
        return sorted;
    }
    private static BigDecimal money(BigDecimal amount) { return amount==null?ZERO:amount.setScale(2,RoundingMode.UNNECESSARY); }
    private static OffsetDateTime now() { return OffsetDateTime.now(ZoneOffset.UTC); }
    private static OffsetDateTime parseOffset(String value) { return OffsetDateTime.parse(value.replace(" ","T")); }
    private static String safeJson(String value) { return value.replace("\\","\\\\").replace("\"","\\\"").replaceAll("[\\r\\n]"," "); }
    private static DossierException bad(String code,String message){return new DossierException(HttpStatus.BAD_REQUEST,code,message);}
    private static DossierException conflict(String code,String message){return new DossierException(HttpStatus.CONFLICT,code,message);}
    private static DossierException notFound(String code,String message){return new DossierException(HttpStatus.NOT_FOUND,code,message);}
    private record CreditRow(long id,long applicationId,long creatorId,BigDecimal outstanding,String status) { }
    private record ExistingPayment(long id,long creditId,BigDecimal amount) { }
    private record InstallmentRow(long id,long creditId,int number,LocalDate dueDate,BigDecimal principalDue,BigDecimal interestDue,BigDecimal remainingPrincipal,BigDecimal remainingInterest) { }
    private record AlertRow(long id,String status,long creatorId,String creditReference,String applicationReference) { }
    private record CollateralRow(long id,long creditId,String creditReference,String creditStatus,long creatorId) { }
    private record ReleaseRow(long id,long collateralId,long requestedBy,String status,String reason,OffsetDateTime createdAt,OffsetDateTime decidedAt,boolean certificate) { }
    private record RateRow(String name,BigDecimal rate,boolean active,byte[] version) { }
    private record InsuranceRow(long id,long applicationId,Long creditId,String status,String creditStatus,long creatorId,UUID consentFileId) { }
    private record ApplicationLink(long id,long clientId,long creatorId,BigDecimal requestedAmount) { }
    private record TopUpRow(long id,String reference,long oldCreditId,String creditReference,long newApplicationId,String newApplicationReference,long requesterId,Long deciderId,BigDecimal outstandingSnapshot,BigDecimal financing,BigDecimal fees,BigDecimal insurance,String status,OffsetDateTime createdAt,OffsetDateTime decidedAt) { }
    public record Download(String name,byte[] bytes) { }
}
