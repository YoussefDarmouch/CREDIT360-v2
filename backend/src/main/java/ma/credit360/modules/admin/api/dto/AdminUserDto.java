package ma.credit360.modules.admin.api.dto;

import java.time.OffsetDateTime;

public record AdminUserDto(Long id, String email, String fullName, String firstName, String lastName,
                           String professionalEmail,
                           String professionalRegistration, String professionalPhone, String professionalFunction,
                           String profilePhotoReference, String roleCode, boolean active,
                           boolean mustChangePassword, String version, OffsetDateTime createdAt,
                           OffsetDateTime lastLoginAt) { }
