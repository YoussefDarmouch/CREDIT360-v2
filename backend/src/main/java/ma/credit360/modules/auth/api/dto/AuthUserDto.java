package ma.credit360.modules.auth.api.dto;

import java.util.List;
import java.time.OffsetDateTime;

public record AuthUserDto(Long id, String email, String fullName, String role,
                          List<String> permissions, boolean mustChangePassword,
                          String firstName, String lastName, String professionalRegistration,
                          String professionalPhone, String professionalFunction, String profilePhotoReference,
                          OffsetDateTime lastLoginAt) { }
