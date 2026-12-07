package ma.credit360.modules.client.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import java.time.LocalDate;
import ma.credit360.common.persistence.SqlServerRowVersionType;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.Type;
import org.hibernate.generator.EventType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "clients", schema = "dbo")
public class ClientEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @Column(name = "national_id", nullable = false, length = 40)
    private String nationalId;

    @Column(name = "last_name", nullable = false, length = 120)
    private String lastName;

    @Column(name = "first_name", nullable = false, length = 120)
    private String firstName;

    @Column(name = "birth_date")
    private LocalDate birthDate;

    @Column(name = "marital_status", length = 30)
    private String maritalStatus;

    @Column(name = "dependents_count")
    private Integer dependentsCount;

    @Column(name = "phone", nullable = false, length = 40)
    private String phone;

    @Column(name = "email", length = 320)
    private String email;

    @Column(name = "address", nullable = false, length = 1000)
    private String address;

    @Column(name = "city", length = 100)
    private String city;

    @Column(name = "country", length = 100)
    private String country;

    @Column(name = "employment_status", length = 40)
    private String employmentStatus;

    @Column(name = "profession", length = 160)
    private String profession;

    @Column(name = "created_by_user_id", nullable = false)
    private Long createdByUserId;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @Version
    @Type(SqlServerRowVersionType.class)
    @Generated(event = {EventType.INSERT, EventType.UPDATE})
    @Column(name = "row_version", nullable = false, insertable = false, updatable = false,
            length = 8, columnDefinition = "rowversion")
    private byte[] rowVersion;

    protected ClientEntity() { }

    public ClientEntity(String nationalId, String lastName, String firstName, LocalDate birthDate,
            String maritalStatus, Integer dependentsCount, String phone, String email, String address,
            String city, String country, String employmentStatus, String profession, Long createdByUserId,
            OffsetDateTime now) {
        this.nationalId = nationalId;
        this.lastName = lastName;
        this.firstName = firstName;
        this.birthDate = birthDate;
        this.maritalStatus = maritalStatus;
        this.dependentsCount = dependentsCount;
        this.phone = phone;
        this.email = email;
        this.address = address;
        this.city = city;
        this.country = country;
        this.employmentStatus = employmentStatus;
        this.profession = profession;
        this.createdByUserId = createdByUserId;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public Long getId() { return id; }
    public String getNationalId() { return nationalId; }
    public String getLastName() { return lastName; }
    public String getFirstName() { return firstName; }
    public LocalDate getBirthDate() { return birthDate; }
    public String getMaritalStatus() { return maritalStatus; }
    public Integer getDependentsCount() { return dependentsCount; }
    public String getPhone() { return phone; }
    public String getEmail() { return email; }
    public String getAddress() { return address; }
    public String getCity() { return city; }
    public String getCountry() { return country; }
    public String getEmploymentStatus() { return employmentStatus; }
    public String getProfession() { return profession; }
    public Long getCreatedByUserId() { return createdByUserId; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public byte[] getRowVersion() { return rowVersion == null ? null : rowVersion.clone(); }

    public void updateProfile(LocalDate birthDate, String maritalStatus, Integer dependentsCount,
            String phone, String email, String address, String city, String country,
            String employmentStatus, String profession, OffsetDateTime at) {
        if (this.birthDate == null && birthDate != null) this.birthDate = birthDate;
        this.maritalStatus = maritalStatus;
        this.dependentsCount = dependentsCount;
        this.phone = phone;
        this.email = email;
        this.address = address;
        this.city = city;
        this.country = country;
        this.employmentStatus = employmentStatus;
        this.profession = profession;
        this.updatedAt = at;
    }
}
