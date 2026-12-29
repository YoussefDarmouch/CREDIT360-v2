package ma.credit360.modules.auth.infrastructure.bootstrap;

import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PersonEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class LocalAccountBootstrap implements ApplicationRunner {
    private static final List<DemoAccount> DEMO_ACCOUNTS = List.of(
            new DemoAccount("CONSEILLER", "CREDIT360_DEMO_CONSEILLER_EMAIL"),
            new DemoAccount("ANALYSTE", "CREDIT360_DEMO_ANALYSTE_EMAIL"),
            new DemoAccount("RESPONSABLE", "CREDIT360_DEMO_RESPONSABLE_EMAIL"),
            new DemoAccount("ADMINISTRATEUR", "CREDIT360_DEMO_ADMINISTRATEUR_EMAIL"));

    private final Environment environment;
    private final UserRepository users;
    private final RoleRepository roles;
    private final PasswordEncoder passwordEncoder;
    private final AuditService audit;

    public LocalAccountBootstrap(Environment environment, UserRepository users, RoleRepository roles,
                                 PasswordEncoder passwordEncoder, AuditService audit) {
        this.environment = environment;
        this.users = users;
        this.roles = roles;
        this.passwordEncoder = passwordEncoder;
        this.audit = audit;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        boolean bootstrapAdmin = environment.acceptsProfiles(org.springframework.core.env.Profiles.of("local-bootstrap"));
        boolean demoUsers = environment.acceptsProfiles(org.springframework.core.env.Profiles.of("local-demo-users"));
        if (!bootstrapAdmin && !demoUsers) return;
        requireLocalDevProfile();
        if (bootstrapAdmin) createFirstAdministrator();
        if (demoUsers) createDemoUsers();
    }

    private void createFirstAdministrator() {
        if (users.existsActiveUserWithRole("ADMINISTRATEUR")) {
            throw new IllegalStateException("An active administrator already exists; bootstrap was refused.");
        }
        String email = requiredEnvironment("CREDIT360_BOOTSTRAP_ADMIN_EMAIL");
        PersonEntity person = localPerson("CREDIT360_BOOTSTRAP_ADMIN", email);
        String password = requiredPassword("CREDIT360_BOOTSTRAP_ADMIN_PASSWORD");
        RoleEntity role = roles.findByRoleCodeAndActiveTrue("ADMINISTRATEUR")
                .orElseThrow(() -> new IllegalStateException("The ADMINISTRATEUR reference role is missing."));
        UserEntity user = users.save(new UserEntity(person, passwordEncoder.encode(password), role));
        audit.record(user.getId(), "AUTH_LOCAL_ADMIN_BOOTSTRAPPED", null);
    }

    private void createDemoUsers() {
        if (!"true".equalsIgnoreCase(environment.getProperty("CREDIT360_ENABLE_DEMO_USERS"))) {
            throw new IllegalStateException("Set CREDIT360_ENABLE_DEMO_USERS=true to explicitly enable local demo accounts.");
        }
        Set<String> configuredEmails = new HashSet<>();
        List<PreparedDemoAccount> pending = new java.util.ArrayList<>();
        for (DemoAccount account : DEMO_ACCOUNTS) {
            String email = requiredEnvironment(account.emailVariable());
            String normalizedEmail = normalizeEmail(email);
            if (!configuredEmails.add(normalizedEmail)) {
                throw new IllegalStateException("Demo account email settings must be distinct.");
            }

            RoleEntity role = roles.findByRoleCodeAndActiveTrue(account.roleCode())
                    .orElseThrow(() -> new IllegalStateException("A reference role is missing: " + account.roleCode()));
            UserEntity existing = users.findByNormalizedEmail(normalizedEmail).orElse(null);
            if (existing != null) {
                if (!existing.isActive() || !account.roleCode().equals(existing.getRole().getRoleCode())) {
                    throw new IllegalStateException("An existing demo email is inactive or assigned to a different role; no account was changed.");
                }
                continue;
            }
            pending.add(new PreparedDemoAccount(account.roleCode(), email, role));
        }

        if (pending.isEmpty()) return;
        String password = requiredPassword("CREDIT360_DEMO_PASSWORD");
        for (PreparedDemoAccount account : pending) {
            users.save(new UserEntity(demoPerson(account.roleCode(), account.email()),
                    passwordEncoder.encode(password), account.role()));
        }
    }

    private void requireLocalDevProfile() {
        if (!environment.acceptsProfiles(org.springframework.core.env.Profiles.of("dev"))
                || environment.acceptsProfiles(org.springframework.core.env.Profiles.of("prod", "test"))) {
            throw new IllegalStateException("Local account bootstrap is allowed only with the dev profile.");
        }
    }

    private String requiredEnvironment(String name) {
        String value = environment.getProperty(name);
        if (value == null || value.isBlank()) throw new IllegalStateException("Required local setting is missing: " + name);
        return value.trim();
    }

    private String optionalEnvironmentOrDefault(String name, String defaultValue) {
        String value = environment.getProperty(name);
        return (value == null || value.isBlank()) ? defaultValue : value.trim();
    }

    private PersonEntity localPerson(String prefix, String email) {
        return new PersonEntity(requiredEnvironment(prefix + "_FIRST_NAME"),
                requiredEnvironment(prefix + "_LAST_NAME"),
                requiredEnvironment(prefix + "_REGISTRATION"), email,
                environment.getProperty(prefix + "_PHONE"),
                requiredEnvironment(prefix + "_FUNCTION"));
    }

    private PersonEntity demoPerson(String roleCode, String email) {
        String prefix = "CREDIT360_DEMO_" + roleCode;
        String roleLabel = switch (roleCode) {
            case "CONSEILLER" -> "Conseiller";
            case "ANALYSTE" -> "Analyste";
            case "RESPONSABLE" -> "Responsable";
            case "ADMINISTRATEUR" -> "Administrateur";
            default -> roleCode;
        };
        return new PersonEntity(
                optionalEnvironmentOrDefault(prefix + "_FIRST_NAME", "Demo"),
                optionalEnvironmentOrDefault(prefix + "_LAST_NAME", roleLabel),
                optionalEnvironmentOrDefault(prefix + "_REGISTRATION", "DEMO-" + roleCode + "-001"),
                email,
                environment.getProperty(prefix + "_PHONE"),
                optionalEnvironmentOrDefault(prefix + "_FUNCTION", roleLabel + " de demonstration"));
    }

    private String requiredPassword(String name) {
        String value = environment.getProperty(name);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("Required local setting is missing: " + name);
        }
        if (value.getBytes(StandardCharsets.UTF_8).length > 72 || value.length() < 12) {
            throw new IllegalStateException(name + " must contain 12 to 72 UTF-8 bytes.");
        }
        return value;
    }

    private static String normalizeEmail(String email) { return email.trim().toLowerCase(Locale.ROOT); }

    private record DemoAccount(String roleCode, String emailVariable) { }
    private record PreparedDemoAccount(String roleCode, String email, RoleEntity role) { }
}
