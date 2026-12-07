package ma.credit360.modules.client.application;

import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.Locale;
import java.util.Set;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.client.api.dto.ClientDto;
import ma.credit360.modules.client.api.dto.CreateClientRequest;
import ma.credit360.modules.client.api.dto.UpdateClientRequest;
import ma.credit360.modules.client.infrastructure.persistence.entity.ClientEntity;
import ma.credit360.modules.client.infrastructure.persistence.repository.ClientRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ClientService {
    private static final Set<String> MARITAL_STATUSES = Set.of("CELIBATAIRE", "MARIE", "DIVORCE", "VEUF");
    private static final Set<String> EMPLOYMENT_STATUSES = Set.of("SALARIE", "FONCTIONNAIRE", "INDEPENDANT",
            "COMMERCANT", "PROFESSION_LIBERALE", "RETRAITE", "SANS_EMPLOI", "AUTRE");
    private static final Set<String> PROFESSION_OPTIONAL_STATUSES = Set.of("RETRAITE", "SANS_EMPLOI");
    private final ClientRepository clients;
    private final AuditService audit;

    public ClientService(ClientRepository clients, AuditService audit) {
        this.clients = clients;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public Page<ClientDto> search(Long actorId, boolean advisorScope, String query, int page, int size) {
        String pattern = normalizeSearch(query);
        return clients.searchAccessible(actorId, advisorScope, pattern,
                PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100)))
                .map(this::toDto);
    }

    @Transactional(readOnly = true)
    public long countAccessible(Long actorId, boolean advisorScope) {
        return clients.countAccessible(actorId, advisorScope);
    }

    @Transactional(readOnly = true)
    public ClientDto get(Long actorId, boolean advisorScope, Long clientId) {
        return clients.findAccessible(clientId, actorId, advisorScope)
                .map(this::toDto)
                .orElseThrow(ClientService::notFound);
    }

    @Transactional
    public ClientDto create(Long actorId, CreateClientRequest request) {
        validateProfile(request.birthDate(), request.maritalStatus(), request.dependentsCount(), request.city(),
                request.country(), request.employmentStatus(), request.profession(), true);
        String nationalId = normalizeNationalId(request.nationalId());
        if (clients.countByNormalizedNationalId(nationalId) > 0) {
            throw duplicateNationalId();
        }
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        ClientEntity client = new ClientEntity(nationalId, request.lastName().trim(), request.firstName().trim(),
                request.birthDate(), normalizeOptional(request.maritalStatus()), request.dependentsCount(),
                request.phone().trim(), normalizeEmail(request.email()), request.address().trim(), request.city().trim(),
                request.country().trim(), request.employmentStatus(), normalizeOptional(request.profession()), actorId, now);
        ClientDto result;
        try {
            result = toDto(clients.saveAndFlush(client));
        } catch (DataIntegrityViolationException exception) {
            if (isNationalIdUniqueViolation(exception)) {
                throw duplicateNationalId();
            }
            throw exception;
        }
        audit.recordAdministrative(actorId, "CLIENT_CREATED", "CLIENT", result.id().toString(), "{}");
        return result;
    }

    @Transactional
    public ClientDto update(Long actorId, boolean advisorScope, Long clientId,
            String expectedVersion, UpdateClientRequest request) {
        ClientEntity client = clients.lockAccessible(clientId, actorId, advisorScope)
                .orElseThrow(ClientService::notFound);
        String currentVersion = encodeVersion(client.getRowVersion());
        if (expectedVersion == null || !currentVersion.equals(normalizeVersion(expectedVersion))) {
            throw new ClientException(HttpStatus.CONFLICT, "STALE_CLIENT_VERSION",
                    "La fiche client a changé. Rechargez-la avant de réessayer.");
        }
        validateUpdateProfile(request, client.getProfession());
        if (client.getBirthDate() != null && request.birthDate() != null
                && !client.getBirthDate().equals(request.birthDate())) {
            throw invalid("La date de naissance ne peut pas être modifiée après son enregistrement.");
        }
        boolean birthDateCompleted = client.getBirthDate() == null && request.birthDate() != null;
        client.updateProfile(request.birthDate(), choose(request.maritalStatus(), client.getMaritalStatus()),
                choose(request.dependentsCount(), client.getDependentsCount()), request.phone().trim(),
                normalizeEmail(request.email()), request.address().trim(), chooseTrimmed(request.city(), client.getCity()),
                chooseTrimmed(request.country(), client.getCountry()), choose(request.employmentStatus(), client.getEmploymentStatus()),
                chooseTrimmed(request.profession(), client.getProfession()),
                OffsetDateTime.now(ZoneOffset.UTC));
        ClientDto result = toDto(clients.saveAndFlush(client));
        audit.recordAdministrative(actorId, birthDateCompleted ? "CLIENT_BIRTH_DATE_COMPLETED" : "CLIENT_UPDATED",
                "CLIENT", clientId.toString(), "{}");
        return result;
    }

    private ClientDto toDto(ClientEntity client) {
        return new ClientDto(client.getId(), client.getNationalId(), client.getFirstName(), client.getLastName(),
                client.getBirthDate(), client.getMaritalStatus(), client.getDependentsCount(),
                client.getPhone(), client.getEmail(), client.getAddress(), client.getCity(), client.getCountry(),
                client.getEmploymentStatus(), client.getProfession(),
                client.getCreatedAt(), client.getUpdatedAt(), encodeVersion(client.getRowVersion()));
    }

    private static void validateProfile(LocalDate birthDate, String maritalStatus, Integer dependentsCount,
            String city, String country, String employmentStatus, String profession, boolean requiredBirthDate) {
        if ((requiredBirthDate && birthDate == null) || (birthDate != null && birthDate.isAfter(LocalDate.now(ZoneOffset.UTC)))) {
            throw invalid(requiredBirthDate ? "La date de naissance est obligatoire et ne peut pas être future."
                    : "La date de naissance ne peut pas être future.");
        }
        if (maritalStatus != null && !maritalStatus.isBlank() && !MARITAL_STATUSES.contains(maritalStatus)) {
            throw invalid("La situation familiale sélectionnée est invalide.");
        }
        if (dependentsCount != null && dependentsCount < 0) {
            throw invalid("Le nombre de personnes à charge ne peut pas être négatif.");
        }
        if (city == null || city.isBlank() || country == null || country.isBlank()) {
            throw invalid("La ville et le pays sont obligatoires.");
        }
        if (employmentStatus == null || !EMPLOYMENT_STATUSES.contains(employmentStatus)) {
            throw invalid("La situation professionnelle sélectionnée est invalide.");
        }
        if (!PROFESSION_OPTIONAL_STATUSES.contains(employmentStatus) && (profession == null || profession.isBlank())) {
            throw invalid("La profession détaillée est obligatoire pour cette situation professionnelle.");
        }
    }

    private static String normalizeOptional(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static void validateUpdateProfile(UpdateClientRequest request, String existingProfession) {
        if (request.birthDate() != null && request.birthDate().isAfter(LocalDate.now(ZoneOffset.UTC))) {
            throw invalid("La date de naissance ne peut pas être future.");
        }
        if (request.maritalStatus() != null && !MARITAL_STATUSES.contains(request.maritalStatus())) {
            throw invalid("La situation familiale sélectionnée est invalide.");
        }
        if (request.dependentsCount() != null && request.dependentsCount() < 0) {
            throw invalid("Le nombre de personnes à charge ne peut pas être négatif.");
        }
        String status = request.employmentStatus();
        if (status != null && !EMPLOYMENT_STATUSES.contains(status)) {
            throw invalid("La situation professionnelle sélectionnée est invalide.");
        }
        String effectiveProfession = chooseTrimmed(request.profession(), existingProfession);
        if (status != null && !PROFESSION_OPTIONAL_STATUSES.contains(status) && effectiveProfession == null) {
            throw invalid("La profession détaillée est obligatoire pour cette situation professionnelle.");
        }
    }

    private static <T> T choose(T requested, T existing) {
        return requested == null ? existing : requested;
    }

    private static String chooseTrimmed(String requested, String existing) {
        String normalized = normalizeOptional(requested);
        return normalized == null ? existing : normalized;
    }

    private static ClientException invalid(String message) {
        return new ClientException(HttpStatus.BAD_REQUEST, "INVALID_CLIENT", message);
    }

    private static String normalizeNationalId(String value) {
        if (value == null || value.isBlank()) {
            throw new ClientException(HttpStatus.BAD_REQUEST, "INVALID_CLIENT", "La CIN est obligatoire.");
        }
        return value.trim().toUpperCase(Locale.ROOT);
    }

    private static String normalizeEmail(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static String normalizeSearch(String value) {
        if (value == null || value.isBlank()) return null;
        String query = value.trim();
        // Treat user-supplied LIKE metacharacters literally rather than as wildcards.
        return "%" + query.toLowerCase(Locale.ROOT).replace("[", "[[]").replace("%", "[%]")
                .replace("_", "[_]") + "%";
    }

    private static String encodeVersion(byte[] version) {
        return version == null ? null : Base64.getUrlEncoder().withoutPadding().encodeToString(version);
    }

    private static String normalizeVersion(String version) {
        String normalized = version.trim();
        if (normalized.startsWith("W/")) normalized = normalized.substring(2).trim();
        if (normalized.length() >= 2 && normalized.startsWith("\"") && normalized.endsWith("\"")) {
            normalized = normalized.substring(1, normalized.length() - 1);
        }
        return normalized;
    }

    private static ClientException notFound() {
        return new ClientException(HttpStatus.NOT_FOUND, "CLIENT_NOT_FOUND", "Client introuvable.");
    }

    private static ClientException duplicateNationalId() {
        return new ClientException(HttpStatus.CONFLICT, "CLIENT_NATIONAL_ID_EXISTS",
                "Un client portant cette CIN existe déjà.");
    }

    private static boolean isNationalIdUniqueViolation(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            String message = cause.getMessage();
            if (message != null && message.contains("UQ_clients_national_id_normalized")) return true;
        }
        return false;
    }
}
