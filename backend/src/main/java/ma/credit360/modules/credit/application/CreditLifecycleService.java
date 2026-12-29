package ma.credit360.modules.credit.application;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import ma.credit360.modules.admin.infrastructure.persistence.repository.FinancialAuthorizationRepository;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.auth.application.EffectivePermissionService;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import ma.credit360.modules.credit.api.dto.ContractDto;
import ma.credit360.modules.credit.api.dto.CreditDto;
import ma.credit360.modules.credit.api.dto.InstallmentDto;
import ma.credit360.modules.credit.api.dto.OtpChallengeDto;
import ma.credit360.modules.credit.api.dto.SignatureConfirmationDto;
import ma.credit360.modules.credit.api.dto.SignatureStatusDto;
import ma.credit360.modules.dossier.application.DossierException;
import ma.credit360.modules.dossier.application.PrivateFileStorage;
import ma.credit360.modules.dossier.application.VerifiedUpload;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.CreditApplicationEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.CreditApplicationRepository;
import ma.credit360.modules.dossier.infrastructure.persistence.repository.StoredFileRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CreditLifecycleService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final List<String> SIGNERS = List.of("CLIENT", "CONSEILLER", "RESPONSABLE");
    private static final int OTP_TTL_MINUTES = 5;
    private static final int OTP_MAX_ATTEMPTS = 5;
    private static final int OTP_RESEND_SECONDS = 60;
    private final JdbcTemplate jdbc;
    private final CreditApplicationRepository applications;
    private final StoredFileRepository storedFiles;
    private final PrivateFileStorage storage;
    private final ContractPdfGenerator pdf;
    private final UserRepository users;
    private final FinancialAuthorizationRepository financialAuthorizations;
    private final EffectivePermissionService permissions;
    private final AuditService audit;
    private final JavaMailSender mail;
    private final LocalDemoOtpMailbox demoOtpMailbox;
    private final Environment environment;
    private final byte[] jwtKey;
    private final boolean localDemoEnabled;
    private final String mailFrom;
    private final String clientSignatureUrl;
    private final GuaranteeService guarantees;

    public CreditLifecycleService(JdbcTemplate jdbc, CreditApplicationRepository applications,
            StoredFileRepository storedFiles, PrivateFileStorage storage, ContractPdfGenerator pdf,
            UserRepository users, FinancialAuthorizationRepository financialAuthorizations,
            EffectivePermissionService permissions, AuditService audit, JavaMailSender mail,
            LocalDemoOtpMailbox demoOtpMailbox,
            Environment environment,
            @Value("${credit360.security.jwt-secret-base64}") String jwtSecret,
            @Value("${credit360.signatures.demo-mode:false}") boolean localDemoEnabled,
            @Value("${credit360.mail.from:}") String mailFrom,
            @Value("${credit360.signatures.client-confirmation-url:http://localhost:4200/signature/client}") String clientSignatureUrl,
            GuaranteeService guarantees) {
        this.jdbc = jdbc; this.applications = applications; this.storedFiles = storedFiles;
        this.storage = storage; this.pdf = pdf; this.users = users;
        this.financialAuthorizations = financialAuthorizations; this.permissions = permissions;
        this.audit = audit; this.mail = mail; this.demoOtpMailbox = demoOtpMailbox; this.environment = environment;
        this.jwtKey = Base64.getDecoder().decode(jwtSecret); this.localDemoEnabled = localDemoEnabled;
        this.mailFrom = mailFrom; this.clientSignatureUrl = clientSignatureUrl;
        this.guarantees = guarantees;
    }

    @Transactional
    public ContractDto generateContract(Long actorId, boolean advisorScope, String reference) {
        requireActorPermission(actorId, "UC-034");
        CreditApplicationEntity app = lockApplication(actorId, advisorScope, reference);
        if (!"ACCEPTE".equals(app.getStatusCode())) throw conflict("CONTRACT_REQUIRES_ACCEPTED_APPLICATION", "Le contrat ne peut être généré que pour un dossier accepté.");
        ApprovedTerms terms = jdbc.query("SELECT TOP (1) d.approved_amount,d.approved_duration_months,d.approved_annual_rate "
                + "FROM dbo.application_decisions d WHERE d.application_id=? AND d.decision_type=N'VALIDATION' ORDER BY d.decided_at DESC",
                rs -> rs.next() ? new ApprovedTerms(rs.getBigDecimal(1), rs.getInt(2), rs.getBigDecimal(3)) : null, app.getId());
        if (terms == null) throw conflict("VALID_DECISION_REQUIRED", "Aucune décision de validation exploitable n'est enregistrée.");
        ClientIdentity client = jdbc.query("SELECT first_name,last_name,national_id FROM dbo.clients WHERE id=?",
                rs -> rs.next() ? new ClientIdentity(rs.getString(1), rs.getString(2), rs.getString(3)) : null, app.getClientId());
        if (client == null) throw notFound("CLIENT_NOT_FOUND", "Le client du dossier est introuvable.");
        int revision = jdbc.queryForObject("SELECT COALESCE(MAX(revision_number),0)+1 FROM dbo.application_documents WITH (UPDLOCK,HOLDLOCK) WHERE application_id=? AND document_type=N'CONTRAT'", Integer.class, app.getId());
        byte[] content = pdf.generate(reference, revision, client.firstName() + " " + client.lastName(), client.nationalId(),
                app.getProductLabelSnapshot(), terms.amount().setScale(2, RoundingMode.HALF_UP).toPlainString(),
                terms.duration(), terms.rate().setScale(6, RoundingMode.HALF_UP).toPlainString());
        PrivateFileStorage.StoredContent file = storage.store(new VerifiedUpload(reference + "-contrat.pdf", "application/pdf", content));
        storedFiles.saveAndFlush(file.metadata());
        byte[] hash = sha256(content);
        Long id = jdbc.queryForObject("INSERT dbo.application_documents(application_id,file_id,document_type,revision_number,content_sha256) "
                + "OUTPUT INSERTED.id VALUES(?,?,N'CONTRAT',?,?)", Long.class, app.getId(), file.metadata().getId(), revision, hash);
        OffsetDateTime generatedAt = OffsetDateTime.now(ZoneOffset.UTC);
        audit.recordAdministrative(actorId, "CONTRACT_GENERATED", "CREDIT_APPLICATION", reference,
                "{\"revision\":" + revision + ",\"sha256\":\"" + HexFormat.of().formatHex(hash) + "\"}");
        return new ContractDto(id, revision, HexFormat.of().formatHex(hash), generatedAt);
    }

    @Transactional(readOnly = true)
    public Download currentContract(Long actorId, boolean advisorScope, String reference) {
        requireActorPermission(actorId, "UC-013");
        CreditApplicationEntity app = visibleApplication(actorId, advisorScope, reference);
        UUID fileId = jdbc.query("SELECT TOP (1) file_id FROM dbo.application_documents WHERE application_id=? AND document_type=N'CONTRAT' ORDER BY revision_number DESC",
                rs -> rs.next() ? UUID.fromString(rs.getString(1)) : null, app.getId());
        if (fileId == null) throw notFound("CONTRACT_NOT_FOUND", "Aucun contrat n'est disponible.");
        var file = storedFiles.findById(fileId).orElseThrow(() -> notFound("CONTRACT_FILE_NOT_FOUND", "Le fichier du contrat est indisponible."));
        return new Download(file.getOriginalName(), storage.read(file));
    }

    @Transactional
    public OtpChallengeDto issueChallenge(Long actorId, boolean advisorScope, String reference, String signerType, boolean loopbackRequest) {
        UserEntity requestingActor = requireActorPermission(actorId, "UC-035");
        String signer = normalizeSigner(signerType);
        if (!SIGNERS.contains(signer)) throw badRequest("INVALID_SIGNER", "Le signataire doit être CLIENT, CONSEILLER ou RESPONSABLE.");
        CreditApplicationEntity app = lockApplication(actorId, advisorScope, reference);
        if (!"ACCEPTE".equals(app.getStatusCode())) throw conflict("SIGNATURE_REQUIRES_ACCEPTED_APPLICATION", "Le dossier doit être accepté avant toute signature.");
        Long documentId = currentDocumentId(app.getId());
        if (documentId == null) throw conflict("CURRENT_CONTRACT_REQUIRED", "Générez d'abord le contrat courant.");
        if (jdbc.queryForObject("SELECT COUNT(*) FROM dbo.digital_signatures WHERE document_id=? AND signer_type=?", Integer.class, documentId, signer) > 0)
            throw conflict("SIGNATURE_ALREADY_RECORDED", "Ce signataire a déjà signé cette version du contrat.");
        Long userId = null, clientId = null;
        String recipient;
        if ("CLIENT".equals(signer)) {
            clientId = app.getClientId();
            recipient = jdbc.query("SELECT email FROM dbo.clients WHERE id=?", rs -> rs.next() ? rs.getString(1) : null, clientId);
        } else {
            requireSignerRole(requestingActor, signer, app);
            userId = actorId;
            recipient = requestingActor.getPerson().getProfessionalEmail();
        }
        boolean demoDelivery = isLocalDemo(loopbackRequest) && localDemoEnabled;
        if (!demoDelivery && (recipient == null || recipient.isBlank())) throw conflict("SIGNER_EMAIL_REQUIRED", "Aucune adresse électronique n'est enregistrée pour ce signataire.");
        Boolean recent = jdbc.queryForObject("SELECT CASE WHEN EXISTS(SELECT 1 FROM dbo.signature_challenges WHERE document_id=? AND signer_type=? "
                + "AND COALESCE(user_id,0)=COALESCE(?,0) AND COALESCE(client_id,0)=COALESCE(?,0) "
                + "AND created_at>DATEADD(SECOND,-?,SYSDATETIMEOFFSET())) THEN 1 ELSE 0 END", Boolean.class,
                documentId, signer, userId, clientId, OTP_RESEND_SECONDS);
        if (Boolean.TRUE.equals(recent)) throw new DossierException(HttpStatus.TOO_MANY_REQUESTS, "OTP_RESEND_THROTTLED", "Veuillez attendre avant de demander un nouveau code.");
        UUID challengeId = UUID.randomUUID();
        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC), expires = now.plusMinutes(OTP_TTL_MINUTES);
        jdbc.update("INSERT dbo.signature_challenges(id,document_id,signer_type,user_id,client_id,otp_digest,created_at,expires_at) VALUES(?,?,?,?,?,?,?,?)",
                challengeId, documentId, signer, userId, clientId, otpDigest(challengeId, code), now, expires);
        if (demoDelivery) {
            demoOtpMailbox.store(challengeId, code, expires);
        } else {
            SimpleMailMessage message = new SimpleMailMessage();
            if (!mailFrom.isBlank()) message.setFrom(mailFrom);
            message.setTo(recipient); message.setSubject("Code de signature CRÉDIT 360°");
            String body = "Votre code de signature du contrat " + reference + " est " + code + ". Il expire dans " + OTP_TTL_MINUTES + " minutes.";
            if ("CLIENT".equals(signer)) body += " Ouvrez ce lien pour confirmer votre signature : " + clientSignatureUrl + "?challengeId=" + challengeId;
            else body += " Confirmez la signature depuis votre espace CRÉDIT 360° sécurisé.";
            message.setText(body);
            try {
                mail.send(message);
            } catch (MailException ex) {
                throw new DossierException(HttpStatus.SERVICE_UNAVAILABLE, "OTP_DELIVERY_FAILED",
                        "L'envoi du code OTP est indisponible; configurez SMTP ou activez le mode local sécurisé en développement.");
            }
        }
        audit.recordAdministrative(actorId, "SIGNATURE_OTP_ISSUED", "CREDIT_APPLICATION", reference,
                "{\"signerType\":\"" + signer + "\"}");
        return new OtpChallengeDto(challengeId, expires, demoDelivery ? "LOCAL_OUTBOX" : "EMAIL");
    }

    @Transactional
    public SignatureConfirmationDto confirm(Long actorId, UUID challengeId, String code, boolean clientCapability) {
        if (!clientCapability) requireActorPermission(actorId, "UC-036");
        Challenge challenge = jdbc.query("SELECT c.document_id,c.signer_type,c.user_id,c.client_id,c.otp_digest,c.expires_at,c.attempt_count,c.consumed_at, "
                + "a.id,a.reference,a.status_code,d.content_sha256 FROM dbo.signature_challenges c WITH (UPDLOCK,ROWLOCK) "
                + "JOIN dbo.application_documents d ON d.id=c.document_id JOIN dbo.credit_applications a ON a.id=d.application_id WHERE c.id=?",
                rs -> rs.next() ? new Challenge(rs.getLong(1), rs.getString(2), (Long)rs.getObject(3), (Long)rs.getObject(4), rs.getBytes(5),
                        rs.getInt(7), rs.getObject(8) != null, rs.getLong(9), rs.getString(10), rs.getString(11), rs.getBytes(12)) : null, challengeId);
        if (challenge == null) { demoOtpMailbox.remove(challengeId); return new SignatureConfirmationDto(false, "CHALLENGE_NOT_FOUND", false); }
        if (challenge.consumed()) { demoOtpMailbox.remove(challengeId); return new SignatureConfirmationDto(false, "CHALLENGE_ALREADY_USED", false); }
        if (challenge.attempts() >= OTP_MAX_ATTEMPTS) { demoOtpMailbox.remove(challengeId); return new SignatureConfirmationDto(false, "OTP_ATTEMPTS_EXCEEDED", false); }
        Long activeDocument = currentDocumentIdForApplication(challenge.applicationId());
        if (!"ACCEPTE".equals(challenge.status()) || activeDocument == null || activeDocument.longValue() != challenge.documentId()) {
            demoOtpMailbox.remove(challengeId);
            return new SignatureConfirmationDto(false, "CONTRACT_NO_LONGER_CURRENT", false);
        }
        boolean isClientChallenge = "CLIENT".equals(challenge.signerType());
        if (isClientChallenge != clientCapability || (!isClientChallenge && (actorId == null || !actorId.equals(challenge.userId()))))
            throw new DossierException(HttpStatus.FORBIDDEN, "SIGNER_IDENTITY_MISMATCH", "Le challenge appartient à une autre identité.");
        if (isClientChallenge && challenge.clientId() == null) throw new DossierException(HttpStatus.FORBIDDEN, "CLIENT_IDENTITY_REQUIRED", "Le challenge client est invalide.");
        Boolean expired = jdbc.queryForObject("SELECT CASE WHEN expires_at<=SYSDATETIMEOFFSET() THEN 1 ELSE 0 END FROM dbo.signature_challenges WHERE id=?", Boolean.class, challengeId);
        if (Boolean.TRUE.equals(expired)) {
            demoOtpMailbox.remove(challengeId);
            audit.recordAdministrative(actorId, "SIGNATURE_OTP_EXPIRED", "CREDIT_APPLICATION", challenge.reference(), "{\"signerType\":\"" + challenge.signerType() + "\"}");
            return new SignatureConfirmationDto(false, "OTP_EXPIRED", false);
        }
        if (!MessageDigest.isEqual(challenge.digest(), otpDigest(challengeId, code))) {
            jdbc.update("UPDATE dbo.signature_challenges SET attempt_count=attempt_count+1 WHERE id=?", challengeId);
            audit.recordAdministrative(actorId, "SIGNATURE_OTP_REJECTED", "CREDIT_APPLICATION", challenge.reference(), "{\"signerType\":\"" + challenge.signerType() + "\"}");
            return new SignatureConfirmationDto(false, "OTP_INVALID", false);
        }
        if (!isClientChallenge) {
            UserEntity user = enabledUser(actorId); requirePermission(user, "UC-036");
            requireSignerRole(user, challenge.signerType(), applicationById(challenge.applicationId()));
        }
        Long currentDoc = currentDocumentIdForApplication(challenge.applicationId());
        if (!java.util.Arrays.equals(challenge.documentHash(), documentHash(currentDoc)))
            return new SignatureConfirmationDto(false, "CONTRACT_HASH_MISMATCH", false);
        jdbc.queryForObject("SELECT id FROM dbo.credit_applications WITH (UPDLOCK,ROWLOCK) WHERE id=?", Long.class, challenge.applicationId());
        jdbc.update("UPDATE dbo.signature_challenges SET consumed_at=SYSDATETIMEOFFSET() WHERE id=? AND consumed_at IS NULL", challengeId);
        demoOtpMailbox.remove(challengeId);
        jdbc.update("INSERT dbo.digital_signatures(document_id,challenge_id,signer_type,user_id,client_id,document_sha256) VALUES(?,?,?,?,?,?)",
                challenge.documentId(), challengeId, challenge.signerType(), challenge.userId(), challenge.clientId(), challenge.documentHash());
        int signed = jdbc.queryForObject("SELECT COUNT(DISTINCT signer_type) FROM dbo.digital_signatures WHERE document_id=? AND document_sha256=?", Integer.class, challenge.documentId(), challenge.documentHash());
        if (signed == 3) {
            CreditApplicationEntity app = applications.findById(challenge.applicationId()).orElseThrow();
            app.markSigned(OffsetDateTime.now(ZoneOffset.UTC)); applications.saveAndFlush(app);
            jdbc.update("INSERT dbo.application_status_history(application_id,actor_user_id,old_status,new_status,action_code) VALUES(?,?,N'ACCEPTE',N'SIGNE',N'TRIPARTITE_SIGNATURE_COMPLETE')",
                    app.getId(), actorId);
            jdbc.update("INSERT dbo.notifications(recipient_user_id,application_id,title,message,notification_type) VALUES(?,?,N'Contrat signé',?,N'CONTRACT_SIGNED')",
                    app.getCreatedByUserId(), app.getId(), "Les trois signatures du contrat " + challenge.reference() + " sont confirmées.");
        }
        audit.recordAdministrative(actorId, "CONTRACT_SIGNED", "CREDIT_APPLICATION", challenge.reference(),
                "{\"signerType\":\"" + challenge.signerType() + "\"}");
        return new SignatureConfirmationDto(true, null, signed == 3);
    }

    @Transactional(readOnly = true)
    public SignatureStatusDto signatureStatus(Long actorId, boolean advisorScope, String reference) {
        requireActorPermission(actorId, "UC-013");
        CreditApplicationEntity app = visibleApplication(actorId, advisorScope, reference);
        Long doc = currentDocumentId(app.getId());
        if (doc == null) throw notFound("CONTRACT_NOT_FOUND", "Aucun contrat n'est disponible.");
        DocumentRevision document = jdbc.query("SELECT revision_number,content_sha256 FROM dbo.application_documents WHERE id=?",
                rs -> rs.next() ? new DocumentRevision(rs.getInt(1), rs.getBytes(2)) : null, doc);
        String hash = HexFormat.of().formatHex(document.hash());
        List<SignatureStatusDto.SignerStatus> signers = jdbc.query("SELECT s.signer_type,CONVERT(varchar(40),MAX(s.signed_at),127) AS signed_at_iso FROM dbo.digital_signatures s WHERE s.document_id=? GROUP BY s.signer_type",
                (rs, n) -> new SignatureStatusDto.SignerStatus(rs.getString(1), true, OffsetDateTime.parse(rs.getString(2))), doc);
        for (String signer : SIGNERS) if (signers.stream().noneMatch(s -> s.signerType().equals(signer)))
            signers = append(signers, new SignatureStatusDto.SignerStatus(signer, false, null));
        return new SignatureStatusDto(doc, document.revision(), hash, signers.stream().allMatch(SignatureStatusDto.SignerStatus::signed), signers);
    }

    @Transactional
    public CreditDto putInPlace(Long actorId, boolean advisorScope, String reference, String idempotencyKey) {
        UserEntity actor = requireActorPermission(actorId, "UC-037");
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > 150) throw badRequest("IDEMPOTENCY_KEY_REQUIRED", "Une clé d'idempotence valide est obligatoire.");
        CreditApplicationEntity app = lockApplication(actorId, advisorScope, reference);
        byte[] requestHash = sha256((reference + "|SIMULATION").getBytes(StandardCharsets.UTF_8));
        ExistingOperation previous = jdbc.query("SELECT idempotency_key,request_sha256,status_code FROM dbo.disbursement_operations WHERE application_id=?",
                rs -> rs.next() ? new ExistingOperation(rs.getString(1), rs.getBytes(2), rs.getString(3)) : null, app.getId());
        if (previous != null) {
            if (previous.key().equals(idempotencyKey) && MessageDigest.isEqual(previous.hash(), requestHash) && "CONFIRMEE".equals(previous.status())) return creditForApplication(app.getId());
            throw conflict("DISBURSEMENT_ALREADY_PROCESSED", "Une mise en place existe déjà pour ce dossier.");
        }
        Boolean keyUsed = jdbc.queryForObject("SELECT CASE WHEN EXISTS(SELECT 1 FROM dbo.disbursement_operations WHERE idempotency_key=?) THEN 1 ELSE 0 END", Boolean.class, idempotencyKey);
        if (Boolean.TRUE.equals(keyUsed)) throw conflict("IDEMPOTENCY_KEY_ALREADY_USED", "Cette clé d'idempotence est déjà associée à une autre opération.");
        if (!"SIGNE".equals(app.getStatusCode())) throw conflict("TRIPARTITE_SIGNATURES_REQUIRED", "La mise en place requiert trois signatures valides du contrat courant.");
        guarantees.assertRequiredGuaranteesConstituted(app.getId());
        Long doc = currentDocumentId(app.getId());
        if (doc == null || jdbc.queryForObject("SELECT COUNT(DISTINCT signer_type) FROM dbo.digital_signatures WHERE document_id=? AND document_sha256=?", Integer.class, doc, documentHash(doc)) != 3)
            throw conflict("TRIPARTITE_SIGNATURES_REQUIRED", "La mise en place requiert trois signatures valides du contrat courant.");
        DecisionTerms terms = approvedTerms(app.getId());
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        UUID opId = UUID.randomUUID();
        jdbc.update("INSERT dbo.disbursement_operations(id,application_id,idempotency_key,request_sha256,status_code,execution_mode,completed_at) VALUES(?,?,?,?,N'CONFIRMEE',N'SIMULATION',SYSDATETIMEOFFSET())",
                opId, app.getId(), idempotencyKey, requestHash);
        BigDecimal monthly = monthlyPayment(terms.amount(), terms.annualRate(), terms.duration());
        String creditReference = "CRD-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16).toUpperCase();
        Long creditId = jdbc.queryForObject("INSERT dbo.credits(reference,application_id,principal_amount,annual_rate,duration_months,monthly_payment,outstanding_principal,disbursed_on,status_code) OUTPUT INSERTED.id VALUES(?,?,?,?,?,?,?,?,'ACTIF')",
                Long.class, creditReference, app.getId(), terms.amount(), terms.annualRate(), terms.duration(), monthly, terms.amount(), today);
        guarantees.attachRequiredToCredit(actorId, app.getId(), creditId);
        createInstallments(creditId, terms.amount(), terms.annualRate(), terms.duration(), monthly, today);
        app.markImplemented(OffsetDateTime.now(ZoneOffset.UTC)); applications.saveAndFlush(app);
        jdbc.update("INSERT dbo.application_status_history(application_id,actor_user_id,old_status,new_status,action_code) VALUES(?,?,N'SIGNE',N'MIS_EN_PLACE',N'DEMO_DISBURSEMENT_CONFIRMED')", app.getId(), actorId);
        jdbc.update("INSERT dbo.notifications(recipient_user_id,application_id,title,message,notification_type) VALUES(?,?,N'Crédit mis en place',?,N'CREDIT_PUT_IN_PLACE')",
                app.getCreatedByUserId(), app.getId(), "Le crédit " + creditReference + " a été mis en place en mode simulation.");
        audit.recordAdministrative(actorId, "CREDIT_PUT_IN_PLACE_SIMULATION", "CREDIT", creditReference,
                "{\"applicationReference\":\"" + reference + "\",\"executionMode\":\"SIMULATION\"}");
        return new CreditDto(creditId, creditReference, reference, terms.amount(), terms.annualRate(), terms.duration(), monthly,
                terms.amount(), "MAD", today, "ACTIF");
    }

    @Transactional(readOnly = true)
    public List<CreditDto> listCredits(Long actorId, boolean advisorScope) {
        requireActorPermission(actorId, "UC-038");
        return jdbc.query("SELECT c.id,c.reference,a.reference AS application_reference,c.principal_amount,c.annual_rate,c.duration_months,c.monthly_payment,c.outstanding_principal,c.currency_code,c.disbursed_on,c.status_code,CONCAT(cl.first_name,N' ',cl.last_name) "
                + "FROM dbo.credits c JOIN dbo.credit_applications a ON a.id=c.application_id JOIN dbo.clients cl ON cl.id=a.client_id WHERE (?=0 OR a.created_by_user_id=?) ORDER BY c.created_at DESC",
                (rs, n) -> new CreditDto(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getBigDecimal(4),rs.getBigDecimal(5),rs.getInt(6),rs.getBigDecimal(7),rs.getBigDecimal(8),rs.getString(9).trim(),rs.getDate(10).toLocalDate(),rs.getString(11),rs.getString(12)),
                advisorScope ? 1 : 0, actorId);
    }

    @Transactional(readOnly = true)
    public List<InstallmentDto> installments(Long actorId, boolean advisorScope, String reference) {
        requireActorPermission(actorId, "UC-039");
        CreditDto credit = creditByReference(actorId, advisorScope, reference);
        if (credit == null) throw notFound("CREDIT_NOT_FOUND", "Crédit introuvable dans votre périmètre.");
        return jdbc.query("SELECT i.installment_number,i.due_date,i.principal_due,i.interest_due,i.status_code,"
                + "i.principal_due-COALESCE((SELECT SUM(x.principal_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0),"
                + "i.interest_due-COALESCE((SELECT SUM(x.interest_amount) FROM dbo.repayment_allocations x WHERE x.installment_id=i.id),0) "
                + "FROM dbo.installments i WHERE i.credit_id=? ORDER BY i.installment_number",
                (rs, n) -> new InstallmentDto(rs.getInt(1),rs.getDate(2).toLocalDate(),rs.getBigDecimal(3),rs.getBigDecimal(4),rs.getString(5),rs.getBigDecimal(6),rs.getBigDecimal(7)), credit.id());
    }

    public static BigDecimal monthlyPayment(BigDecimal principal, BigDecimal annualRatePercent, int months) {
        BigDecimal monthlyRate = annualRatePercent.divide(BigDecimal.valueOf(1200), 12, RoundingMode.HALF_UP);
        if (monthlyRate.signum() == 0) return principal.divide(BigDecimal.valueOf(months), 2, RoundingMode.HALF_UP);
        BigDecimal growth = BigDecimal.ONE.add(monthlyRate).pow(months, MathContext.DECIMAL128);
        BigDecimal denominator = BigDecimal.ONE.subtract(BigDecimal.ONE.divide(growth, MathContext.DECIMAL128));
        return principal.multiply(monthlyRate).divide(denominator, 12, RoundingMode.HALF_UP).setScale(2, RoundingMode.HALF_UP);
    }

    private void createInstallments(Long creditId, BigDecimal principal, BigDecimal annualRate, int months, BigDecimal payment, LocalDate disbursedOn) {
        BigDecimal rate = annualRate.divide(BigDecimal.valueOf(1200), 12, RoundingMode.HALF_UP);
        BigDecimal remaining = principal;
        for (int month = 1; month <= months; month++) {
            BigDecimal interest = remaining.multiply(rate).setScale(2, RoundingMode.HALF_UP);
            BigDecimal principalDue = month == months ? remaining : payment.subtract(interest).setScale(2, RoundingMode.HALF_UP).min(remaining);
            if (rate.signum() == 0) principalDue = month == months ? remaining : principal.divide(BigDecimal.valueOf(months), 2, RoundingMode.DOWN);
            jdbc.update("INSERT dbo.installments(credit_id,installment_number,due_date,principal_due,interest_due,status_code) VALUES(?,?,?,?,?,N'A_PAYER')",
                    creditId, month, disbursedOn.plusMonths(month), principalDue, interest);
            remaining = remaining.subtract(principalDue).max(BigDecimal.ZERO);
        }
    }

    private CreditApplicationEntity lockApplication(Long actorId, boolean advisorScope, String reference) {
        return applications.lockAccessible(reference, actorId, advisorScope).orElseThrow(() -> notFound("APPLICATION_NOT_FOUND", "Dossier introuvable dans votre périmètre."));
    }
    private CreditApplicationEntity visibleApplication(Long actorId, boolean advisorScope, String reference) {
        return applications.findByReference(reference).filter(a -> !advisorScope || a.getCreatedByUserId().equals(actorId))
                .orElseThrow(() -> notFound("APPLICATION_NOT_FOUND", "Dossier introuvable dans votre périmètre."));
    }
    private Long currentDocumentId(Long applicationId) { return currentDocumentIdForApplication(applicationId); }
    private Long currentDocumentIdForApplication(Long applicationId) {
        return jdbc.query("SELECT TOP (1) id FROM dbo.application_documents WHERE application_id=? AND document_type=N'CONTRAT' ORDER BY revision_number DESC",
                rs -> rs.next() ? rs.getLong(1) : null, applicationId);
    }
    private byte[] documentHash(Long documentId) {
        return jdbc.query("SELECT content_sha256 FROM dbo.application_documents WHERE id=?", rs -> rs.next() ? rs.getBytes(1) : null, documentId);
    }
    private CreditApplicationEntity applicationById(Long id) { return applications.findById(id).orElseThrow(); }
    private UserEntity enabledUser(Long id) {
        UserEntity user = users.findById(id).orElseThrow(() -> notFound("USER_NOT_FOUND", "Utilisateur introuvable."));
        if (!user.isActive() || !user.getRole().isActive()) throw new DossierException(HttpStatus.FORBIDDEN, "SIGNER_INACTIVE", "Le compte du signataire est inactif.");
        return user;
    }
    private UserEntity requireActorPermission(Long id, String permission) {
        UserEntity user = enabledUser(id);
        requirePermission(user, permission);
        return user;
    }
    private void requirePermission(UserEntity user, String code) {
        if (!permissions.forUser(user).contains(code)) throw new DossierException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission effective requise : " + code + ".");
    }
    private void requireSignerRole(UserEntity user, String signer, CreditApplicationEntity app) {
        String role = user.getRole().getRoleCode();
        if ("CONSEILLER".equals(signer) && (!"CONSEILLER".equals(role) || !app.getCreatedByUserId().equals(user.getId())))
            throw new DossierException(HttpStatus.FORBIDDEN, "ADVISOR_SIGNER_MISMATCH", "Le signataire conseiller doit être le conseiller créateur du dossier.");
        if ("RESPONSABLE".equals(signer)) {
            if (!"RESPONSABLE".equals(role)) throw new DossierException(HttpStatus.FORBIDDEN, "RESPONSABLE_REQUIRED", "Un responsable habilité doit signer.");
            var authorization = financialAuthorizations.findEffectiveForRole(role, OffsetDateTime.now(ZoneOffset.UTC)).orElse(null);
            DecisionTerms terms = approvedTerms(app.getId());
            if (authorization == null || !authorization.isCanValidate() || terms.amount().compareTo(authorization.getMinAmount()) < 0 || terms.amount().compareTo(authorization.getMaxAmount()) > 0)
                throw new DossierException(HttpStatus.FORBIDDEN, "RESPONSABLE_FINANCIAL_AUTHORIZATION_REQUIRED", "L'habilitation financière active du responsable ne couvre pas le montant approuvé.");
            if (app.getCreatedByUserId().equals(user.getId())) throw new DossierException(HttpStatus.FORBIDDEN, "SELF_APPROVAL_FORBIDDEN", "Le créateur du dossier ne peut pas assurer la signature de validation.");
        }
    }
    private DecisionTerms approvedTerms(Long applicationId) {
        return jdbc.query("SELECT TOP (1) approved_amount,approved_duration_months,approved_annual_rate FROM dbo.application_decisions WHERE application_id=? AND decision_type=N'VALIDATION' ORDER BY decided_at DESC",
                rs -> rs.next() ? new DecisionTerms(rs.getBigDecimal(1),rs.getInt(2),rs.getBigDecimal(3)) : null, applicationId);
    }
    private CreditDto creditForApplication(Long applicationId) {
        return jdbc.query("SELECT c.id,c.reference,a.reference,c.principal_amount,c.annual_rate,c.duration_months,c.monthly_payment,c.outstanding_principal,c.currency_code,c.disbursed_on,c.status_code,CONCAT(cl.first_name,N' ',cl.last_name) FROM dbo.credits c JOIN dbo.credit_applications a ON a.id=c.application_id JOIN dbo.clients cl ON cl.id=a.client_id WHERE c.application_id=?",
                rs -> rs.next() ? new CreditDto(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getBigDecimal(4),rs.getBigDecimal(5),rs.getInt(6),rs.getBigDecimal(7),rs.getBigDecimal(8),rs.getString(9).trim(),rs.getDate(10).toLocalDate(),rs.getString(11),rs.getString(12)) : null, applicationId);
    }
    private CreditDto creditByReference(Long actorId, boolean advisorScope, String reference) {
        return jdbc.query("SELECT c.id,c.reference,a.reference,c.principal_amount,c.annual_rate,c.duration_months,c.monthly_payment,c.outstanding_principal,c.currency_code,c.disbursed_on,c.status_code,CONCAT(cl.first_name,N' ',cl.last_name) FROM dbo.credits c JOIN dbo.credit_applications a ON a.id=c.application_id JOIN dbo.clients cl ON cl.id=a.client_id WHERE c.reference=? AND (?=0 OR a.created_by_user_id=?)",
                rs -> rs.next() ? new CreditDto(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getBigDecimal(4),rs.getBigDecimal(5),rs.getInt(6),rs.getBigDecimal(7),rs.getBigDecimal(8),rs.getString(9).trim(),rs.getDate(10).toLocalDate(),rs.getString(11),rs.getString(12)) : null,
                reference, advisorScope ? 1 : 0, actorId);
    }
    private boolean isLocalDemo(boolean loopbackRequest) {
        return loopbackRequest && (environment.acceptsProfiles(Profiles.of("dev")) || environment.acceptsProfiles(Profiles.of("test")));
    }
    private static String normalizeSigner(String signer) { return signer == null ? "" : signer.toUpperCase(java.util.Locale.ROOT); }
    private byte[] otpDigest(UUID challenge, String code) {
        try { Mac mac = Mac.getInstance("HmacSHA256"); mac.init(new SecretKeySpec(jwtKey, "HmacSHA256"));
            mac.update("credit360:signature-otp:v1:".getBytes(StandardCharsets.UTF_8)); mac.update(challenge.toString().getBytes(StandardCharsets.US_ASCII)); mac.update((byte)':');
            return mac.doFinal(code.getBytes(StandardCharsets.US_ASCII));
        } catch (Exception ex) { throw new IllegalStateException("OTP digest unavailable", ex); }
    }
    private static byte[] sha256(byte[] value) { try { return MessageDigest.getInstance("SHA-256").digest(value); } catch (Exception ex) { throw new IllegalStateException(ex); } }
    private static <T> List<T> append(List<T> values, T value) { java.util.ArrayList<T> result = new java.util.ArrayList<>(values); result.add(value); return List.copyOf(result); }
    private static DossierException conflict(String code, String msg) { return new DossierException(HttpStatus.CONFLICT, code, msg); }
    private static DossierException notFound(String code, String msg) { return new DossierException(HttpStatus.NOT_FOUND, code, msg); }
    private static DossierException badRequest(String code, String msg) { return new DossierException(HttpStatus.BAD_REQUEST, code, msg); }

    public record Download(String name, byte[] bytes) { }
    private record ApprovedTerms(BigDecimal amount, int duration, BigDecimal rate) { }
    private record DecisionTerms(BigDecimal amount, int duration, BigDecimal annualRate) { }
    private record ClientIdentity(String firstName, String lastName, String nationalId) { }
    private record ExistingOperation(String key, byte[] hash, String status) { }
    private record DocumentRevision(int revision, byte[] hash) { }
    private record Challenge(long documentId, String signerType, Long userId, Long clientId, byte[] digest,
            int attempts, boolean consumed, long applicationId, String reference, String status, byte[] documentHash) { }
}
