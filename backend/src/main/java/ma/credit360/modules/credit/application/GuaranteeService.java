package ma.credit360.modules.credit.application;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.credit.api.dto.*;
import ma.credit360.modules.dossier.api.dto.CreateApplicationRequest;
import ma.credit360.modules.dossier.application.DossierException;
import ma.credit360.modules.dossier.application.PrivateFileStorage;
import ma.credit360.modules.dossier.application.UploadContentValidator;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.StoredFileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class GuaranteeService {
    private final JdbcTemplate jdbc;
    private final AuditService audit;
    private final UploadContentValidator validator;
    private final PrivateFileStorage storage;
    private final StoredFileRepository files;

    public GuaranteeService(JdbcTemplate jdbc, AuditService audit, UploadContentValidator validator,
            PrivateFileStorage storage, StoredFileRepository files) {
        this.jdbc=jdbc; this.audit=audit; this.validator=validator; this.storage=storage; this.files=files;
    }

    @Transactional(readOnly=true)
    public List<GuaranteeDto> list(long actor, boolean advisorScope, String applicationReference) {
        require(actor,"UC-077");
        Long app=applicationId(actor,advisorScope,applicationReference);
        List<Long> ids=jdbc.query("SELECT id FROM dbo.application_guarantees WHERE application_id=? ORDER BY id",(rs,n)->rs.getLong(1),app);
        return ids.stream().map(this::getById).toList();
    }

    @Transactional
    public void proposeAtCreation(long actor,long applicationId,List<CreateApplicationRequest.ProposedGuarantee> proposals) {
        require(actor,"UC-073");
        Integer counselor=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.users WHERE id=? AND role_code=N'CONSEILLER' AND active=1",Integer.class,actor);
        if(counselor==null||counselor==0) throw forbidden();
        if(proposals.size()>20) throw bad("Un dossier ne peut contenir plus de 20 garanties proposées.");
        for(var proposal:proposals) {
            String type=proposal.type().trim().toUpperCase(java.util.Locale.ROOT);
            if(!List.of("HYPOTHEQUE","GAGE").contains(type)) throw bad("Le type doit être HYPOTHEQUE ou GAGE.");
            Long id=jdbc.queryForObject("INSERT dbo.application_guarantees(application_id,guarantee_type,designation,proposed_by_user_id) OUTPUT INSERTED.id VALUES(?,?,?,?)",Long.class,applicationId,type,proposal.designation().trim(),actor);
            history(id,actor,"PROPOSEE",null);
        }
        audit.recordAdministrative(actor,"GUARANTEES_PROPOSED_WITH_APPLICATION","CREDIT_APPLICATION",Long.toString(applicationId),"{\"count\":"+proposals.size()+"}");
    }

    @Transactional
    public GuaranteeDto propose(long actor, String role, boolean advisorScope, String reference, GuaranteeCreateRequest request) {
        require(actor,"UC-073");
        if(!"CONSEILLER".equals(role)) throw forbidden();
        long app=editableApplication(actor,advisorScope,reference);
        String type=request.type().trim().toUpperCase(java.util.Locale.ROOT);
        if(!List.of("HYPOTHEQUE","GAGE").contains(type)) throw bad("Le type doit être HYPOTHEQUE ou GAGE.");
        Long id=jdbc.queryForObject("INSERT dbo.application_guarantees(application_id,guarantee_type,designation,proposed_by_user_id) OUTPUT INSERTED.id VALUES(?,?,?,?)",Long.class,app,type,request.designation().trim(),actor);
        history(id,actor,"PROPOSEE",null);
        audit.recordAdministrative(actor,"GUARANTEE_PROPOSED","CREDIT_APPLICATION",reference,"{\"type\":\""+type+"\"}");
        return getById(id);
    }

    @Transactional
    public GuaranteeDto update(long actor, String role, boolean advisorScope, String reference,long id,String ifMatch,GuaranteeUpdateRequest request) {
        require(actor,"UC-073"); if(!"CONSEILLER".equals(role)) throw forbidden();
        long app=editableApplication(actor,advisorScope,reference);
        int changed=jdbc.update("UPDATE dbo.application_guarantees SET designation=?,updated_at=SYSDATETIMEOFFSET() WHERE id=? AND application_id=? AND proposed_by_user_id=? AND status_code=N'PROPOSEE' AND row_version=?",request.designation().trim(),id,app,actor,decodeVersion(ifMatch));
        if(changed!=1) throw conflict("GUARANTEE_CHANGED","La garantie n'est plus modifiable ou sa version a changé.");
        history(id,actor,"MODIFIEE",null); audit.recordAdministrative(actor,"GUARANTEE_UPDATED","CREDIT_APPLICATION",reference,"{\"guaranteeId\":"+id+"}");
        return getById(id);
    }

    @Transactional
    public GuaranteeDto assess(long actor, String role,long id,GuaranteeAssessmentRequest request, MultipartFile evidence) {
        require(actor,"UC-074"); if(!List.of("ANALYSTE","RESPONSABLE","ADMINISTRATEUR").contains(role)) throw forbidden();
        Long app=guaranteeApplication(actor,role,id);
        UUID file=evidence==null||evidence.isEmpty()
                ? jdbc.query("SELECT TOP(1) gd.file_id FROM dbo.guarantee_documents gd JOIN dbo.stored_files sf ON sf.id=gd.file_id AND sf.scan_status=N'READY' WHERE gd.application_guarantee_id=? AND gd.document_type=N'EVALUATION' ORDER BY gd.uploaded_at DESC,gd.id DESC",rs->rs.next()?UUID.fromString(rs.getString(1)):null,id)
                : store(evidence);
        if(file==null) throw conflict("GUARANTEE_ASSESSMENT_EVIDENCE_REQUIRED","Ajoutez un justificatif EVALUATION valide avant d’enregistrer l’évaluation.");
        jdbc.update("INSERT dbo.guarantee_assessments(application_guarantee_id,assessed_value,assessed_on,observations,assessed_by_user_id,evidence_file_id) VALUES(?,?,?,?,?,?)",id,request.value(),request.assessedOn(),trimToNull(request.observations()),actor,file);
        int changed=jdbc.update("UPDATE dbo.application_guarantees SET status_code=N'EVALUEE',updated_at=SYSDATETIMEOFFSET() WHERE id=? AND status_code IN(N'PROPOSEE',N'EVALUEE')",id);
        if(changed!=1) throw conflict("GUARANTEE_NOT_ASSESSABLE","Une garantie déjà constituée ou rattachée au crédit ne peut plus être évaluée dans le dossier.");
        history(id,actor,"EVALUEE",request.value().toPlainString()+" MAD");
        audit.recordAdministrative(actor,"GUARANTEE_ASSESSED","CREDIT_APPLICATION",app.toString(),"{\"guaranteeId\":"+id+",\"value\":"+request.value().toPlainString()+"}");
        return getById(id);
    }

    @Transactional
    public GuaranteeDocumentDto uploadDocument(long actor,String role,long id,String type,MultipartFile file) {
        if(file==null||file.isEmpty()) throw bad("Le justificatif est obligatoire.");
        String code=type==null?"":type.trim().toUpperCase(java.util.Locale.ROOT);
        if(code.isEmpty()||code.length()>80) throw bad("Le type de justificatif est obligatoire.");
        long app=guaranteeApplication(actor,role,id);
        if("CONSEILLER".equals(role)) { require(actor,"UC-073"); ownerCheck(actor,app); if(!code.equals("JUSTIFICATIF")) throw forbidden(); }
        else if("ANALYSTE".equals(role)) { require(actor,"UC-074"); if(!code.equals("EVALUATION")&&!code.equals("JUSTIFICATIF")) throw forbidden(); }
        else if("RESPONSABLE".equals(role)) { if(code.equals("CONSTITUTION")) require(actor,"UC-076"); else if(code.equals("EVALUATION")) require(actor,"UC-074"); else throw forbidden(); }
        else if("ADMINISTRATEUR".equals(role)) { if(code.equals("EVALUATION")) require(actor,"UC-074"); else throw forbidden(); }
        else throw forbidden();
        UUID fileId=store(file);
        jdbc.update("INSERT dbo.guarantee_documents(application_guarantee_id,file_id,document_type,uploaded_by_user_id) VALUES(?,?,?,?)",id,fileId,code,actor);
        history(id,actor,"JUSTIFICATIF_AJOUTE",code);
        audit.recordAdministrative(actor,"GUARANTEE_DOCUMENT_UPLOADED","CREDIT_APPLICATION",Long.toString(app),"{\"guaranteeId\":"+id+",\"documentType\":\""+code+"\"}");
        return jdbc.queryForObject("SELECT CONVERT(varchar(36),sf.id),sf.original_name,gd.document_type,gd.uploaded_at FROM dbo.guarantee_documents gd JOIN dbo.stored_files sf ON sf.id=gd.file_id WHERE gd.file_id=?",(rs,n)->new GuaranteeDocumentDto(rs.getString(1),rs.getString(2),rs.getString(3),rs.getObject(4,OffsetDateTime.class)),fileId);
    }

    @Transactional
    public GuaranteeDto require(long actor,String role,long guaranteeId,GuaranteeRequirementRequest request) {
        require(actor,"UC-075"); if(!List.of("ANALYSTE","RESPONSABLE","ADMINISTRATEUR").contains(role)) throw forbidden();
        Long app=guaranteeApplication(actor,role,guaranteeId);
        String applicationStatus=jdbc.queryForObject("SELECT status_code FROM dbo.credit_applications WHERE id=?",String.class,app);
        if(!List.of("ACCEPTE","SIGNE").contains(applicationStatus)) throw conflict("VALIDATED_DECISION_REQUIRED","Une décision de validation est requise avant la mise en place pour exiger une garantie.");
        Integer assessmentCount=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.guarantee_assessments WHERE application_guarantee_id=?",Integer.class,guaranteeId);
        if(assessmentCount==null||assessmentCount==0) throw conflict("GUARANTEE_ASSESSMENT_REQUIRED","Une évaluation historisée est requise avant d'exiger la garantie.");
        String guaranteeStatus=jdbc.queryForObject("SELECT status_code FROM dbo.application_guarantees WHERE id=?",String.class,guaranteeId);
        if(!"EVALUEE".equals(guaranteeStatus)) throw conflict("GUARANTEE_NOT_EVALUATED","La garantie doit être évaluée avant son exigence.");
        String roleCode=jdbc.queryForObject("SELECT role_code FROM dbo.users WHERE id=? AND active=1",String.class,actor);
        if(!authorized(roleCode,request.securedAmount())) throw forbidden();
        Integer decisionOk=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.application_decisions WHERE id=? AND application_id=? AND decision_type=N'VALIDATION' AND decided_by_user_id=?",Integer.class,request.decisionId(),app,actor);
        if(decisionOk==null||decisionOk!=1) throw conflict("AUTHORIZED_DECISION_REQUIRED","La garantie doit être rattachée à une décision de validation créée par le décideur habilité.");
        jdbc.queryForObject("SELECT id FROM dbo.application_guarantees WITH(UPDLOCK,HOLDLOCK) WHERE id=?",Long.class,guaranteeId);
        Integer existing=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.decision_required_guarantees WHERE decision_id=? AND application_guarantee_id=?",Integer.class,request.decisionId(),guaranteeId);
        if(existing!=null&&existing>0) throw conflict("GUARANTEE_ALREADY_REQUIRED","Cette garantie est déjà enregistrée comme exigence de la décision.");
        jdbc.update("INSERT dbo.decision_required_guarantees(decision_id,application_guarantee_id,secured_amount,required_by_user_id) VALUES(?,?,?,?)",request.decisionId(),guaranteeId,request.securedAmount(),actor);
        history(guaranteeId,actor,"EXIGEE",request.securedAmount().toPlainString()+" MAD");
        audit.recordAdministrative(actor,"GUARANTEE_REQUIRED","CREDIT_APPLICATION",app.toString(),"{\"guaranteeId\":"+guaranteeId+",\"securedAmount\":"+request.securedAmount().toPlainString()+"}");
        return getById(guaranteeId);
    }

    @Transactional
    public GuaranteeDto confirmConstitution(long actor,String role,long id,GuaranteeConstitutionRequest request) {
        require(actor,"UC-076"); if(!"RESPONSABLE".equals(role)) throw forbidden();
        Long app=guaranteeApplication(actor,role,id);
        String status=jdbc.queryForObject("SELECT status_code FROM dbo.credit_applications WHERE id=?",String.class,app);
        if(!List.of("ACCEPTE","SIGNE").contains(status)) throw conflict("VALIDATED_DECISION_REQUIRED","La constitution ne peut être confirmée qu'après validation et avant la mise en place du dossier.");
        Integer required=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.decision_required_guarantees WHERE application_guarantee_id=?",Integer.class,id);
        if(required==null||required==0) throw conflict("GUARANTEE_NOT_REQUIRED","Seule une garantie exigée par une décision peut être confirmée pour la mise en place.");
        Integer proof=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.stored_files WHERE id=? AND scan_status=N'READY'",Integer.class,request.proofFileId());
        Integer uploaded=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.guarantee_documents WHERE application_guarantee_id=? AND file_id=? AND document_type=N'CONSTITUTION'",Integer.class,id,request.proofFileId());
        if(proof==null||proof==0||uploaded==null||uploaded==0) throw bad("Ajoutez d'abord le justificatif de constitution dans la catégorie CONSTITUTION.");
        int count=jdbc.update("INSERT dbo.guarantee_constitutions(application_guarantee_id,registration_reference,registered_on,proof_file_id,confirmed_by_user_id) VALUES(?,?,?,?,?)",id,request.registrationReference().trim(),request.registeredOn(),request.proofFileId(),actor);
        if(count!=1) throw conflict("GUARANTEE_ALREADY_CONFIRMED","La constitution documentaire est déjà confirmée.");
        jdbc.update("UPDATE dbo.application_guarantees SET status_code=N'CONSTITUEE',updated_at=SYSDATETIMEOFFSET() WHERE id=?",id);
        history(id,actor,"CONSTITUTION_DOCUMENTAIRE_CONFIRmee",request.registrationReference().trim());
        audit.recordAdministrative(actor,"GUARANTEE_CONSTITUTION_CONFIRMED","CREDIT_APPLICATION",app.toString(),"{\"guaranteeId\":"+id+"}");
        return getById(id);
    }

    @Transactional(readOnly=true)
    public byte[] downloadDocument(long actor,String role,boolean advisorScope,String reference,UUID fileId) {
        require(actor,"UC-077"); long app=applicationId(actor,advisorScope,reference);
        Integer attached=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.guarantee_documents gd JOIN dbo.application_guarantees g ON g.id=gd.application_guarantee_id WHERE gd.file_id=? AND g.application_id=?",Integer.class,fileId,app);
        if(attached==null||attached==0) throw new DossierException(HttpStatus.NOT_FOUND,"GUARANTEE_DOCUMENT_NOT_FOUND","Le justificatif est introuvable dans ce dossier.");
        if("CONSEILLER".equals(role)) ownerCheck(actor,app);
        var entity=files.findById(fileId).orElseThrow(); return storage.read(entity);
    }

    @Transactional(readOnly=true)
    public void assertRequiredGuaranteesConstituted(long applicationId) {
        Integer missing=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.decision_required_guarantees r JOIN dbo.application_decisions d ON d.id=r.decision_id JOIN dbo.application_guarantees g ON g.id=r.application_guarantee_id LEFT JOIN dbo.guarantee_constitutions c ON c.application_guarantee_id=g.id WHERE d.application_id=? AND (g.application_id<>d.application_id OR c.application_guarantee_id IS NULL OR g.status_code<>N'CONSTITUEE')",Integer.class,applicationId);
        if(missing!=null&&missing>0) throw conflict("REQUIRED_GUARANTEES_NOT_CONSTITUTED","La mise en place est bloquée : une garantie exigée n'a pas encore reçu sa confirmation documentaire par le RESPONSABLE.");
    }

    @Transactional
    public void attachRequiredToCredit(long actor,long applicationId,long creditId) {
        List<AttachRow> rows=jdbc.query("SELECT g.id,g.guarantee_type,g.designation,ev.assessed_value,r.secured_amount,c.registration_reference,c.registered_on,c.proof_file_id FROM dbo.decision_required_guarantees r JOIN dbo.application_decisions d ON d.id=r.decision_id JOIN dbo.application_guarantees g ON g.id=r.application_guarantee_id JOIN dbo.guarantee_constitutions c ON c.application_guarantee_id=g.id OUTER APPLY(SELECT TOP(1) assessed_value FROM dbo.guarantee_assessments x WHERE x.application_guarantee_id=g.id ORDER BY x.id DESC) ev WHERE d.application_id=? AND g.status_code=N'CONSTITUEE' ORDER BY g.id",(rs,n)->new AttachRow(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getBigDecimal(4),rs.getBigDecimal(5),rs.getString(6),rs.getObject(7,LocalDate.class),UUID.fromString(rs.getString(8))),applicationId);
        for(AttachRow row:rows) {
            jdbc.update("INSERT dbo.collaterals(credit_id,collateral_type,description,application_guarantee_id,estimated_asset_value,secured_amount,registration_reference,registered_on,constitution_proof_file_id) VALUES(?,?,?,?,?,?,?,?,?)",creditId,row.type,row.designation,row.id,row.value,row.secured,row.registration,row.registered,row.proof);
            jdbc.update("UPDATE dbo.application_guarantees SET status_code=N'RATTACHEE_AU_CREDIT',updated_at=SYSDATETIMEOFFSET() WHERE id=? AND status_code=N'CONSTITUEE'",row.id);
            history(row.id,actor,"RATTACHEE_AU_CREDIT",Long.toString(creditId));
        }
    }

    private UUID store(MultipartFile upload) {
        try { var verified=validator.validate(upload.getOriginalFilename(),upload.getBytes()); var stored=storage.store(verified); files.saveAndFlush(stored.metadata()); return stored.metadata().getId(); }
        catch(java.io.IOException ex) { throw bad("Le fichier n'a pas pu être lu."); }
    }
    private GuaranteeDto getById(long id) {
        Base row=jdbc.query("SELECT g.id,a.reference,g.guarantee_type,g.designation,g.status_code,g.row_version,ev.assessed_value,ev.assessed_on,ev.observations,dg.secured_amount,co.registration_reference,co.registered_on,CASE WHEN dg.application_guarantee_id IS NULL THEN 0 ELSE 1 END,CASE WHEN co.application_guarantee_id IS NULL THEN 0 ELSE 1 END FROM dbo.application_guarantees g JOIN dbo.credit_applications a ON a.id=g.application_id OUTER APPLY(SELECT TOP(1) assessed_value,assessed_on,observations FROM dbo.guarantee_assessments x WHERE x.application_guarantee_id=g.id ORDER BY x.id DESC) ev OUTER APPLY(SELECT TOP(1) application_guarantee_id,secured_amount FROM dbo.decision_required_guarantees x JOIN dbo.application_decisions d ON d.id=x.decision_id WHERE x.application_guarantee_id=g.id ORDER BY d.decided_at DESC) dg LEFT JOIN dbo.guarantee_constitutions co ON co.application_guarantee_id=g.id WHERE g.id=?",rs->rs.next()?new Base(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getString(4),rs.getString(5),Base64.getEncoder().encodeToString(rs.getBytes(6)),rs.getBigDecimal(7),rs.getObject(8,LocalDate.class),rs.getString(9),rs.getBigDecimal(10),rs.getString(11),rs.getObject(12,LocalDate.class),rs.getBoolean(13),rs.getBoolean(14)):null,id);
        if(row==null) throw new DossierException(HttpStatus.NOT_FOUND,"GUARANTEE_NOT_FOUND","La garantie est introuvable.");
        List<GuaranteeDto.GuaranteeDocumentDto> docs=jdbc.query("SELECT CONVERT(varchar(36),f.id),f.original_name,d.document_type,d.uploaded_at FROM dbo.guarantee_documents d JOIN dbo.stored_files f ON f.id=d.file_id WHERE d.application_guarantee_id=? ORDER BY d.uploaded_at",(rs,n)->new GuaranteeDto.GuaranteeDocumentDto(rs.getString(1),rs.getString(2),rs.getString(3),rs.getObject(4,OffsetDateTime.class)),id);
        List<GuaranteeDto.GuaranteeHistoryDto> history=jdbc.query("SELECT event_code,detail,occurred_at FROM dbo.guarantee_history WHERE application_guarantee_id=? ORDER BY occurred_at,id",(rs,n)->new GuaranteeDto.GuaranteeHistoryDto(rs.getString(1),rs.getString(2),rs.getObject(3,OffsetDateTime.class)),id);
        return new GuaranteeDto(row.id,row.reference,row.type,row.designation,row.status,row.value,row.date,row.observations,row.secured,row.registration,row.registered,row.required,row.confirmed,docs,history,row.version);
    }
    private long editableApplication(long actor,boolean advisor,String reference) { long id=applicationId(actor,advisor,reference); String status=jdbc.queryForObject("SELECT status_code FROM dbo.credit_applications WHERE id=?",String.class,id); if(!List.of("A_COMPLETER","COMPLEMENT_REQUIS").contains(status)) throw conflict("GUARANTEE_DOSSIER_LOCKED","Les garanties ne sont modifiables que tant que le dossier est en constitution ou en complément."); return id; }
    private long applicationId(long actor,boolean advisor,String reference) {
        Long id=jdbc.query("SELECT id FROM dbo.credit_applications WHERE reference=? AND (?=0 OR created_by_user_id=?)",rs->rs.next()?rs.getLong(1):null,reference,advisor?1:0,actor);
        if(id==null) throw new DossierException(HttpStatus.NOT_FOUND,"APPLICATION_NOT_FOUND","Dossier introuvable dans votre périmètre.");
        assertApplicationScope(actor,actorRole(actor),id);
        return id;
    }
    private long guaranteeApplication(long actor,String role,long id) {
        Long app=jdbc.query("SELECT application_id FROM dbo.application_guarantees WHERE id=?",rs->rs.next()?rs.getLong(1):null,id);
        if(app==null) throw new DossierException(HttpStatus.NOT_FOUND,"GUARANTEE_NOT_FOUND","La garantie est introuvable.");
        String currentRole=actorRole(actor);
        if(!currentRole.equals(role)) throw forbidden();
        assertApplicationScope(actor,currentRole,app);
        return app;
    }
    private String actorRole(long actor) {
        String role=jdbc.query("SELECT role_code FROM dbo.users WHERE id=? AND active=1",rs->rs.next()?rs.getString(1):null,actor);
        if(role==null) throw forbidden();
        return role;
    }
    private void assertApplicationScope(long actor,String role,long applicationId) {
        if("CONSEILLER".equals(role)) { ownerCheck(actor,applicationId); return; }
        if("ANALYSTE".equals(role)) {
            Integer assigned=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_applications WHERE id=? AND assigned_analyst_user_id=?",Integer.class,applicationId,actor);
            if(assigned==null||assigned==0) throw new DossierException(HttpStatus.FORBIDDEN,"ANALYSIS_NOT_ASSIGNED_TO_USER","This application is not assigned to the analyst.");
        }
    }
    private void ownerCheck(long actor,long app) { Integer n=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.credit_applications WHERE id=? AND created_by_user_id=?",Integer.class,app,actor); if(n==null||n==0) throw new DossierException(HttpStatus.NOT_FOUND,"APPLICATION_NOT_FOUND","Dossier introuvable dans votre périmètre."); }
    private void require(long actor,String code) { Integer n=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.users u JOIN dbo.roles r ON r.role_code=u.role_code JOIN dbo.role_permissions rp ON rp.role_code=u.role_code JOIN dbo.permissions p ON p.permission_code=rp.permission_code WHERE u.id=? AND u.active=1 AND r.active=1 AND p.active=1 AND p.permission_code=? AND NOT EXISTS(SELECT 1 FROM dbo.user_permissions d WHERE d.user_id=u.id AND d.permission_code=p.permission_code)",Integer.class,actor,code); if(n==null||n==0) throw forbidden(); }
    private boolean authorized(String role,BigDecimal amount) { Integer n=jdbc.queryForObject("SELECT COUNT(*) FROM dbo.financial_authorizations WHERE role_code=? AND active=1 AND can_validate=1 AND currency_code='MAD' AND effective_from<=SYSDATETIMEOFFSET() AND (effective_to IS NULL OR effective_to>SYSDATETIMEOFFSET()) AND min_amount<=? AND max_amount>=?",Integer.class,role,amount,amount); return n!=null&&n>0; }
    private void history(long id,Long actor,String event,String detail) { jdbc.update("INSERT dbo.guarantee_history(application_guarantee_id,actor_user_id,event_code,detail) VALUES(?,?,?,?)",id,actor,event,detail); }
    private static byte[] decodeVersion(String value) { try { String s=value.replace("\"","").trim(); if(s.isEmpty()) return new byte[0]; return Base64.getDecoder().decode(s); } catch(IllegalArgumentException ex) { throw bad("L'en-tête If-Match est invalide."); } }
    private static String trimToNull(String s) { return s==null||s.isBlank()?null:s.trim(); }
    private static DossierException bad(String message) { return new DossierException(HttpStatus.BAD_REQUEST,"INVALID_GUARANTEE",message); }
    private static DossierException forbidden() { return new DossierException(HttpStatus.FORBIDDEN,"PERMISSION_DENIED","Permission effective ou rôle requis absent."); }
    private static DossierException conflict(String code,String message) { return new DossierException(HttpStatus.CONFLICT,code,message); }
    private record Base(long id,String reference,String type,String designation,String status,String version,BigDecimal value,LocalDate date,String observations,BigDecimal secured,String registration,LocalDate registered,boolean required,boolean confirmed) { }
    private record AttachRow(long id,String type,String designation,BigDecimal value,BigDecimal secured,String registration,LocalDate registered,UUID proof) { }
}
