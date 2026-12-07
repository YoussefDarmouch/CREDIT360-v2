package ma.credit360.modules.auth.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import ma.credit360.common.persistence.SqlServerRowVersionType;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.Type;
import org.hibernate.generator.EventType;

@Entity
@Table(name = "person", schema = "dbo")
public class PersonEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "first_name", length = 100) private String firstName;
    @Column(name = "last_name", length = 100) private String lastName;
    @Column(name = "professional_registration", length = 80) private String professionalRegistration;
    @Column(name = "professional_email", nullable = false, length = 320) private String professionalEmail;
    @Column(name = "professional_phone", length = 40) private String professionalPhone;
    @Column(name = "professional_function", length = 160) private String professionalFunction;
    @Column(name = "profile_photo_reference", length = 500) private String profilePhotoReference;
    @Column(name = "legacy_display_name", length = 200) private String legacyDisplayName;
    @Column(name = "created_at", nullable = false) private OffsetDateTime createdAt;
    @Column(name = "updated_at", nullable = false) private OffsetDateTime updatedAt;
    @Version @Type(SqlServerRowVersionType.class) @Generated(event = {EventType.INSERT, EventType.UPDATE})
    @Column(name = "row_version", nullable = false, insertable = false, updatable = false, length = 8, columnDefinition = "rowversion")
    private byte[] rowVersion;

    protected PersonEntity() { }
    public PersonEntity(String firstName, String lastName, String registration, String email,
            String phone, String function) {
        update(firstName, lastName, registration, email, phone, function, OffsetDateTime.now(ZoneOffset.UTC));
        this.createdAt = this.updatedAt;
    }
    public static PersonEntity legacy(String email, String displayName) {
        PersonEntity person = new PersonEntity();
        person.professionalEmail = email.trim();
        person.legacyDisplayName = displayName.trim();
        person.createdAt = OffsetDateTime.now(ZoneOffset.UTC);
        person.updatedAt = person.createdAt;
        return person;
    }
    public void update(String firstName, String lastName, String registration, String email,
            String phone, String function, OffsetDateTime at) {
        this.firstName = firstName == null || firstName.isBlank() ? null : firstName.trim();
        this.lastName = lastName == null || lastName.isBlank() ? null : lastName.trim();
        this.professionalRegistration = registration == null || registration.isBlank() ? null : registration.trim();
        this.professionalEmail = email.trim();
        this.professionalPhone = phone == null || phone.isBlank() ? null : phone.trim();
        this.professionalFunction = function == null || function.isBlank() ? null : function.trim();
        this.updatedAt = at;
    }
    public Long getId() { return id; }
    public String getFirstName() { return firstName; }
    public String getLastName() { return lastName; }
    public String getProfessionalRegistration() { return professionalRegistration; }
    public String getProfessionalEmail() { return professionalEmail; }
    public String getProfessionalPhone() { return professionalPhone; }
    public String getProfessionalFunction() { return professionalFunction; }
    public String getProfilePhotoReference() { return profilePhotoReference; }
    public String getLegacyDisplayName() { return legacyDisplayName; }
    public String getDisplayName() { return firstName == null || lastName == null ? legacyDisplayName : firstName + " " + lastName; }
    public byte[] getRowVersion() { return rowVersion == null ? null : rowVersion.clone(); }
}
