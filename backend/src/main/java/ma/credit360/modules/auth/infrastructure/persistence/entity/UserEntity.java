package ma.credit360.modules.auth.infrastructure.persistence.entity;

import java.time.OffsetDateTime;
import ma.credit360.common.persistence.SqlServerRowVersionType;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.Type;
import org.hibernate.generator.EventType;
import jakarta.persistence.Column;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "users", schema = "dbo")
public class UserEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @Column(name = "email", nullable = false, length = 320)
    private String email;

    @Column(name = "full_name", nullable = false, length = 200)
    private String fullName;

    @OneToOne(fetch = FetchType.LAZY, optional = false, cascade = CascadeType.PERSIST)
    @JoinColumn(name = "person_id", nullable = false, unique = true)
    private PersonEntity person;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "role_code", nullable = false)
    private RoleEntity role;

    @Column(name = "active", nullable = false)
    private boolean active;

    @Column(name = "must_change_password", nullable = false)
    private boolean mustChangePassword;

    @Version
    @Type(SqlServerRowVersionType.class)
    @Generated(event = {EventType.INSERT, EventType.UPDATE})
    @Column(name = "row_version", nullable = false, insertable = false, updatable = false,
            length = 8, columnDefinition = "rowversion")
    private byte[] rowVersion;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @Column(name = "last_login_at")
    private OffsetDateTime lastLoginAt;

    @Column(name = "password_changed_at")
    private OffsetDateTime passwordChangedAt;

    protected UserEntity() { }

    public UserEntity(String email, String fullName, String passwordHash, RoleEntity role) {
        this(PersonEntity.legacy(email, fullName), passwordHash, role);
    }

    public UserEntity(PersonEntity person, String passwordHash, RoleEntity role) {
        this.person = person;
        String email = person.getProfessionalEmail();
        String fullName = person.getDisplayName();
        this.email = email.trim();
        this.fullName = fullName.trim();
        this.passwordHash = passwordHash;
        this.role = role;
        this.active = true;
        this.createdAt = OffsetDateTime.now(java.time.ZoneOffset.UTC);
        this.updatedAt = this.createdAt;
    }

    public Long getId() { return id; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public String getEmail() { return person.getProfessionalEmail(); }
    public String getFullName() { return person.getDisplayName(); }
    public PersonEntity getPerson() { return person; }
    public OffsetDateTime getLastLoginAt() { return lastLoginAt; }
    public OffsetDateTime getPasswordChangedAt() { return passwordChangedAt; }
    public String getPasswordHash() { return passwordHash; }
    public RoleEntity getRole() { return role; }
    public boolean isActive() { return active; }
    public boolean isMustChangePassword() { return mustChangePassword; }
    public byte[] getRowVersion() { return rowVersion == null ? null : rowVersion.clone(); }
    public void changePassword(String encodedPassword, OffsetDateTime changedAt) {
        this.passwordHash = encodedPassword;
        this.passwordChangedAt = changedAt;
        this.updatedAt = changedAt;
        this.mustChangePassword = false;
    }
    public void setAdministrativePassword(String encodedPassword, OffsetDateTime changedAt) {
        this.passwordHash = encodedPassword;
        this.passwordChangedAt = changedAt;
        this.updatedAt = changedAt;
        this.mustChangePassword = true;
    }
    public void updateAdministration(String email, String fullName, RoleEntity role, boolean active,
                                     OffsetDateTime changedAt) {
        this.person.update(this.person.getFirstName(), this.person.getLastName(),
                this.person.getProfessionalRegistration(), email, this.person.getProfessionalPhone(),
                this.person.getProfessionalFunction(), changedAt);
        this.email = email.trim();
        this.fullName = fullName.trim();
        this.role = role;
        this.active = active;
        this.updatedAt = changedAt;
    }

    public void updateProfessionalIdentity(String firstName, String lastName, String registration,
            String email, String phone, String function, RoleEntity role, boolean active, OffsetDateTime changedAt) {
        this.person.update(firstName, lastName, registration, email, phone, function, changedAt);
        this.email = email.trim();
        this.fullName = this.person.getDisplayName();
        this.role = role;
        this.active = active;
        this.updatedAt = changedAt;
    }

    public void markSuccessfulLogin(OffsetDateTime at) { this.lastLoginAt = at; }
    public void setActiveAtCreation(boolean active) { this.active = active; }
}
