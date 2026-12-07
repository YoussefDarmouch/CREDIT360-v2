package ma.credit360.modules.client.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.util.Base64;
import java.util.Optional;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.client.api.dto.CreateClientRequest;
import ma.credit360.modules.client.api.dto.UpdateClientRequest;
import ma.credit360.modules.client.infrastructure.persistence.entity.ClientEntity;
import ma.credit360.modules.client.infrastructure.persistence.repository.ClientRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class ClientServiceTest {
    private static final byte[] ROW_VERSION = new byte[] {1, 2, 3, 4, 5, 6, 7, 8};
    private static final String VERSION = Base64.getUrlEncoder().withoutPadding().encodeToString(ROW_VERSION);

    @Mock ClientRepository clients;
    @Mock AuditService audit;
    @InjectMocks ClientService service;

    @BeforeEach
    void noSharedState() { }

    @Test
    void createsClientWithNormalizedCinAndAuthenticatedCreatorAndAuditsWithoutPii() {
        when(clients.countByNormalizedNationalId("CIN-123")).thenReturn(0L);
        when(clients.saveAndFlush(any(ClientEntity.class))).thenAnswer(invocation -> {
            ClientEntity entity = invocation.getArgument(0);
            ReflectionTestUtils.setField(entity, "id", 42L);
            ReflectionTestUtils.setField(entity, "rowVersion", ROW_VERSION);
            return entity;
        });

        var result = service.create(19L, createRequest(" cin-123 "));

        ArgumentCaptor<ClientEntity> entity = ArgumentCaptor.forClass(ClientEntity.class);
        verify(clients).saveAndFlush(entity.capture());
        assertThat(entity.getValue().getNationalId()).isEqualTo("CIN-123");
        assertThat(entity.getValue().getCreatedByUserId()).isEqualTo(19L);
        assertThat(result.version()).isEqualTo(VERSION);
        verify(audit).recordAdministrative(19L, "CLIENT_CREATED", "CLIENT", "42", "{}");
    }

    @Test
    void duplicateCinReturnsGenericConflictWithoutSavingOrAuditing() {
        when(clients.countByNormalizedNationalId("CIN-123")).thenReturn(1L);

        assertThatThrownBy(() -> service.create(19L, createRequest("cin-123")))
                .isInstanceOfSatisfying(ClientException.class, error -> {
                    assertThat(error.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(error.getCode()).isEqualTo("CLIENT_NATIONAL_ID_EXISTS");
                    assertThat(error.getMessage()).doesNotContain("Samira", "El Amrani", "0600000000");
                });
        verify(clients, never()).saveAndFlush(any());
        verify(audit, never()).recordAdministrative(anyLong(), anyString(), anyString(), anyString(), anyString());
    }

    @Test
    void rejectsFutureBirthDateAndNegativeDependentsWithoutWriting() {
        var future = new CreateClientRequest("CIN-123", "Samira", "El Amrani", LocalDate.now().plusDays(1),
                null, -1, "0600000000", null, "Casablanca", "Casablanca", "Maroc", "INDEPENDANT", "Artisane");
        assertThatThrownBy(() -> service.create(19L, future)).isInstanceOfSatisfying(ClientException.class,
                error -> assertThat(error.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        verify(clients, never()).saveAndFlush(any());

        var negative = new CreateClientRequest("CIN-123", "Samira", "El Amrani", LocalDate.of(1988, 1, 1),
                null, -1, "0600000000", null, "Casablanca", "Casablanca", "Maroc", "INDEPENDANT", "Artisane");
        assertThatThrownBy(() -> service.create(19L, negative)).isInstanceOfSatisfying(ClientException.class,
                error -> assertThat(error.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        verify(clients, never()).saveAndFlush(any());
    }

    @Test
    void rejectsValuesOutsideTheFamilyAndEmploymentCatalogs() {
        var invalidFamily = new CreateClientRequest("CIN-123", "Samira", "El Amrani", LocalDate.of(1988, 1, 1),
                "PACSE", 0, "0600000000", null, "Casablanca", "Casablanca", "Maroc", "INDEPENDANT", "Artisane");
        assertThatThrownBy(() -> service.create(19L, invalidFamily)).isInstanceOfSatisfying(ClientException.class,
                error -> assertThat(error.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        var invalidEmployment = new CreateClientRequest("CIN-123", "Samira", "El Amrani", LocalDate.of(1988, 1, 1),
                null, 0, "0600000000", null, "Casablanca", "Casablanca", "Maroc", "ETUDIANT", "Étudiante");
        assertThatThrownBy(() -> service.create(19L, invalidEmployment)).isInstanceOfSatisfying(ClientException.class,
                error -> assertThat(error.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        verify(clients, never()).saveAndFlush(any());
    }

    @Test
    void permitsNoDetailedProfessionForUnemployedOrRetiredClients() {
        when(clients.countByNormalizedNationalId("CIN-123")).thenReturn(0L);
        when(clients.saveAndFlush(any(ClientEntity.class))).thenAnswer(invocation -> {
            ClientEntity saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", 42L);
            ReflectionTestUtils.setField(saved, "rowVersion", ROW_VERSION);
            return saved;
        });
        var request = new CreateClientRequest("CIN-123", "Samira", "El Amrani", LocalDate.of(1988, 1, 1),
                null, null, "0600000000", null, "Casablanca", "Casablanca", "Maroc", "SANS_EMPLOI", null);

        var result = service.create(19L, request);

        assertThat(result.profession()).isNull();
        verify(audit).recordAdministrative(19L, "CLIENT_CREATED", "CLIENT", "42", "{}");
    }

    @Test
    void completesMissingLegacyProfileAndUsesASeparateBirthDateAuditAction() {
        ClientEntity entity = entity();
        ReflectionTestUtils.setField(entity, "birthDate", null);
        ReflectionTestUtils.setField(entity, "maritalStatus", null);
        ReflectionTestUtils.setField(entity, "dependentsCount", null);
        ReflectionTestUtils.setField(entity, "city", null);
        ReflectionTestUtils.setField(entity, "country", null);
        ReflectionTestUtils.setField(entity, "employmentStatus", null);
        when(clients.lockAccessible(42L, 19L, true)).thenReturn(Optional.of(entity));
        when(clients.saveAndFlush(entity)).thenReturn(entity);

        service.update(19L, true, 42L, VERSION, new UpdateClientRequest("0611111111", null, "Rabat", null,
                LocalDate.of(1988, 1, 1), "MARIE", 2, "Rabat", "Maroc", "COMMERCANT"));

        assertThat(entity.getBirthDate()).isEqualTo(LocalDate.of(1988, 1, 1));
        assertThat(entity.getMaritalStatus()).isEqualTo("MARIE");
        assertThat(entity.getDependentsCount()).isEqualTo(2);
        assertThat(entity.getCity()).isEqualTo("Rabat");
        assertThat(entity.getCountry()).isEqualTo("Maroc");
        assertThat(entity.getEmploymentStatus()).isEqualTo("COMMERCANT");
        verify(audit).recordAdministrative(19L, "CLIENT_BIRTH_DATE_COMPLETED", "CLIENT", "42", "{}");
    }

    @Test
    void legacyClientCanChangeContactFieldsWithoutFillingOrOverwritingMissingV014Fields() {
        ClientEntity entity = entity();
        ReflectionTestUtils.setField(entity, "birthDate", null);
        ReflectionTestUtils.setField(entity, "maritalStatus", null);
        ReflectionTestUtils.setField(entity, "dependentsCount", null);
        ReflectionTestUtils.setField(entity, "city", null);
        ReflectionTestUtils.setField(entity, "country", null);
        ReflectionTestUtils.setField(entity, "employmentStatus", null);
        when(clients.lockAccessible(42L, 19L, true)).thenReturn(Optional.of(entity));
        when(clients.saveAndFlush(entity)).thenReturn(entity);

        service.update(19L, true, 42L, VERSION, new UpdateClientRequest("0611111111", null, "Rabat", null,
                null, null, null, null, null, null));

        assertThat(entity.getPhone()).isEqualTo("0611111111");
        assertThat(entity.getAddress()).isEqualTo("Rabat");
        assertThat(entity.getBirthDate()).isNull();
        assertThat(entity.getMaritalStatus()).isNull();
        assertThat(entity.getDependentsCount()).isNull();
        assertThat(entity.getCity()).isNull();
        assertThat(entity.getCountry()).isNull();
        assertThat(entity.getEmploymentStatus()).isNull();
        verify(audit).recordAdministrative(19L, "CLIENT_UPDATED", "CLIENT", "42", "{}");
    }

    @Test
    void cannotChangeAnExistingBirthDateThroughOrdinaryUpdate() {
        ClientEntity entity = entity();
        when(clients.lockAccessible(42L, 19L, true)).thenReturn(Optional.of(entity));

        assertThatThrownBy(() -> service.update(19L, true, 42L, VERSION, new UpdateClientRequest("0611111111", null,
                "Rabat", "Artisane", LocalDate.of(1989, 1, 1), "MARIE", 1, "Rabat", "Maroc", "COMMERCANT")))
                .isInstanceOfSatisfying(ClientException.class, error -> assertThat(error.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        verify(clients, never()).saveAndFlush(any());
        verify(audit, never()).recordAdministrative(anyLong(), anyString(), anyString(), anyString(), anyString());
    }

    @Test
    void appliesAdvisorScopeAndQueryBeforeTheRequestedPage() {
        when(clients.searchAccessible(eq(19L), eq(true), eq("%cin-123%"), any(PageRequest.class)))
                .thenReturn(new PageImpl<>(java.util.List.of(), PageRequest.of(2, 20), 41));

        var result = service.search(19L, true, " CIN-123 ", 2, 20);

        assertThat(result.getTotalElements()).isEqualTo(41);
        verify(clients).searchAccessible(eq(19L), eq(true), eq("%cin-123%"), eq(PageRequest.of(2, 20)));
    }

    @Test
    void missingOrOutOfScopeClientIsTheSameNonRevealingNotFound() {
        when(clients.findAccessible(88L, 19L, true)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.get(19L, true, 88L))
                .isInstanceOfSatisfying(ClientException.class, error -> {
                    assertThat(error.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                    assertThat(error.getCode()).isEqualTo("CLIENT_NOT_FOUND");
                });
    }

    @Test
    void updatesOnlyContactFieldsWhenRowVersionMatchesAndAuditsAtomically() {
        ClientEntity entity = entity();
        when(clients.lockAccessible(42L, 19L, true)).thenReturn(Optional.of(entity));
        when(clients.saveAndFlush(entity)).thenReturn(entity);

        var result = service.update(19L, true, 42L, VERSION, updateRequest("0611111111"));

        assertThat(entity.getNationalId()).isEqualTo("CIN-123");
        assertThat(entity.getFirstName()).isEqualTo("Samira");
        assertThat(entity.getLastName()).isEqualTo("El Amrani");
        assertThat(entity.getPhone()).isEqualTo("0611111111");
        assertThat(entity.getEmail()).isNull();
        assertThat(entity.getAddress()).isEqualTo("Rabat");
        assertThat(entity.getProfession()).isEqualTo("Artisane");
        assertThat(result.version()).isEqualTo(VERSION);
        verify(audit).recordAdministrative(19L, "CLIENT_UPDATED", "CLIENT", "42", "{}");
    }

    @Test
    void staleRowVersionRejectsWithoutUpdateOrAudit() {
        ClientEntity entity = entity();
        when(clients.lockAccessible(42L, 19L, true)).thenReturn(Optional.of(entity));

        assertThatThrownBy(() -> service.update(19L, true, 42L, "stale", updateRequest("0611111111")))
                .isInstanceOfSatisfying(ClientException.class, error -> {
                    assertThat(error.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(error.getCode()).isEqualTo("STALE_CLIENT_VERSION");
                });
        verify(clients, never()).saveAndFlush(any());
        verify(audit, never()).recordAdministrative(anyLong(), anyString(), anyString(), anyString(), anyString());
    }

    private ClientEntity entity() {
        ClientEntity entity = new ClientEntity("CIN-123", "El Amrani", "Samira", LocalDate.of(1988, 1, 1),
                "MARIE", 1, "0600000000", "samira@example.test", "Casablanca", "Casablanca", "Maroc",
                "COMMERCANT", "Commerce", 19L, OffsetDateTime.parse("2026-12-05T10:00:00Z"));
        ReflectionTestUtils.setField(entity, "id", 42L);
        ReflectionTestUtils.setField(entity, "rowVersion", ROW_VERSION);
        return entity;
    }

    private CreateClientRequest createRequest(String nationalId) {
        return new CreateClientRequest(nationalId, "Samira", "El Amrani", LocalDate.of(1988, 1, 1),
                "MARIE", 1, "0600000000", "samira@example.test", "Casablanca", "Casablanca", "Maroc",
                "COMMERCANT", "Commerce");
    }

    private UpdateClientRequest updateRequest(String phone) {
        return new UpdateClientRequest(phone, null, "Rabat", "Artisane", null, "MARIE", 1,
                "Rabat", "Maroc", "COMMERCANT");
    }
}
