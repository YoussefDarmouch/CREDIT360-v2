package ma.credit360.modules.client.api.dto;

import java.time.OffsetDateTime;
import java.time.LocalDate;

public record ClientDto(Long id, String nationalId, String firstName, String lastName,
        LocalDate birthDate, String maritalStatus, Integer dependentsCount,
        String phone, String email, String address, String city, String country,
        String employmentStatus, String profession,
        OffsetDateTime createdAt, OffsetDateTime updatedAt, String version) { }
