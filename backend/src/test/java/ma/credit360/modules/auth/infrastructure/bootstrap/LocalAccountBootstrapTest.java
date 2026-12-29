package ma.credit360.modules.auth.infrastructure.bootstrap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.Locale;
import java.util.UUID;
import ma.credit360.modules.auth.application.AuditService;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.repository.RoleRepository;
import ma.credit360.modules.auth.infrastructure.persistence.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

class LocalAccountBootstrapTest {
    private static final String DEMO_PASSWORD = UUID.randomUUID().toString().replace("-", "") + "!";
    private static final Map<String, String> ACCOUNTS = Map.of(
            "CONSEILLER", "conseiller@credit360.ma",
            "ANALYSTE", "analyste@credit360.ma",
            "RESPONSABLE", "responsable@credit360.ma",
            "ADMINISTRATEUR", "admin@credit360.ma");

    private MockEnvironment environment;
    private UserRepository users;
    private RoleRepository roles;
    private BCryptPasswordEncoder passwordEncoder;
    private final Map<String, UserEntity> inMemoryUsers = new HashMap<>();
    private LocalAccountBootstrap bootstrap;

    @BeforeEach
    void setUp() {
        environment = new MockEnvironment();
        environment.setActiveProfiles("dev", "local-demo-users");
        environment.setProperty("CREDIT360_ENABLE_DEMO_USERS", "true");
        environment.setProperty("CREDIT360_DEMO_PASSWORD", DEMO_PASSWORD);
        ACCOUNTS.forEach((role, email) -> {
            String prefix = "CREDIT360_DEMO_" + role;
            environment.setProperty(prefix + "_EMAIL", email);
            environment.setProperty(prefix + "_FIRST_NAME", "Demo");
            environment.setProperty(prefix + "_LAST_NAME", role);
            environment.setProperty(prefix + "_REGISTRATION", "DEMO-" + role);
            environment.setProperty(prefix + "_FUNCTION", role);
        });

        users = mock(UserRepository.class);
        roles = mock(RoleRepository.class);
        passwordEncoder = new BCryptPasswordEncoder();
        AuditService audit = mock(AuditService.class);

        ACCOUNTS.keySet().forEach(role -> when(roles.findByRoleCodeAndActiveTrue(role))
                .thenReturn(Optional.of(new RoleEntity(role, role))));
        when(users.findByNormalizedEmail(anyString())).thenAnswer(invocation ->
                Optional.ofNullable(inMemoryUsers.get(invocation.getArgument(0))));
        when(users.save(any(UserEntity.class))).thenAnswer(invocation -> {
            UserEntity user = invocation.getArgument(0);
            inMemoryUsers.put(user.getEmail().trim().toLowerCase(Locale.ROOT), user);
            return user;
        });

        bootstrap = new LocalAccountBootstrap(environment, users, roles, passwordEncoder, audit);
    }

    @Test
    void createsFourActiveRoleSpecificUsersWithBcryptAndRerunsWithoutChangingThem() {
        ApplicationArguments arguments = mock(ApplicationArguments.class);

        bootstrap.run(arguments);

        assertThat(inMemoryUsers).hasSize(4);
        for (Map.Entry<String, String> account : ACCOUNTS.entrySet()) {
            UserEntity user = inMemoryUsers.get(account.getValue());
            assertThat(user).isNotNull();
            assertThat(user.isActive()).isTrue();
            assertThat(user.getRole().getRoleCode()).isEqualTo(account.getKey());
            assertThat(user.getPasswordHash()).startsWith("$2").isNotEqualTo(DEMO_PASSWORD);
            assertThat(passwordEncoder.matches(DEMO_PASSWORD, user.getPasswordHash())).isTrue();
        }

        bootstrap.run(arguments);

        assertThat(inMemoryUsers).hasSize(4);
        verify(users, times(4)).save(any(UserEntity.class));
    }

    @Test
    void refusesAnExistingDemoEmailAssignedToAnotherRoleBeforeCreatingAnything() {
        String email = ACCOUNTS.get("CONSEILLER");
        UserEntity conflictingUser = new UserEntity(email, "Compte existant", "already-hashed",
                new RoleEntity("ADMINISTRATEUR", "Administrateur"));
        inMemoryUsers.put(email, conflictingUser);

        assertThatThrownBy(() -> bootstrap.run(mock(ApplicationArguments.class)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("different role");
        assertThat(inMemoryUsers).hasSize(1);
        verify(users, times(0)).save(any(UserEntity.class));
    }

    @Test
    void usesDefaultDemoPersonMetadataWhenOptionalProfileFieldsAreMissing() {
        MockEnvironment minimalEnv = new MockEnvironment();
        minimalEnv.setActiveProfiles("dev", "local-demo-users");
        minimalEnv.setProperty("CREDIT360_ENABLE_DEMO_USERS", "true");
        minimalEnv.setProperty("CREDIT360_DEMO_PASSWORD", DEMO_PASSWORD);
        ACCOUNTS.forEach((role, email) -> minimalEnv.setProperty("CREDIT360_DEMO_" + role + "_EMAIL", email));

        LocalAccountBootstrap minimalBootstrap = new LocalAccountBootstrap(
                minimalEnv, users, roles, passwordEncoder, mock(AuditService.class));

        minimalBootstrap.run(mock(ApplicationArguments.class));

        assertThat(inMemoryUsers).hasSize(4);
        verify(users, times(4)).save(any(UserEntity.class));
    }

    @Test
    void runsDemoBootstrapInNonWebContextWithoutHttpSecurity() {
        String password = UUID.randomUUID().toString().replace("-", "") + "!";
        ApplicationContextRunner contextRunner = new ApplicationContextRunner()
                .withUserConfiguration(NonWebBootstrapConfiguration.class)
                .withPropertyValues(
                        "spring.main.web-application-type=none",
                        "spring.profiles.active=dev,local-demo-users",
                        "CREDIT360_ENABLE_DEMO_USERS=true",
                        "CREDIT360_DEMO_PASSWORD=" + password,
                        "CREDIT360_DEMO_CONSEILLER_EMAIL=conseiller@credit360.ma",
                        "CREDIT360_DEMO_CONSEILLER_FIRST_NAME=Demo",
                        "CREDIT360_DEMO_CONSEILLER_LAST_NAME=Conseiller",
                        "CREDIT360_DEMO_CONSEILLER_REGISTRATION=DEMO-CONSEILLER",
                        "CREDIT360_DEMO_CONSEILLER_FUNCTION=Conseiller",
                        "CREDIT360_DEMO_ANALYSTE_EMAIL=analyste@credit360.ma",
                        "CREDIT360_DEMO_ANALYSTE_FIRST_NAME=Demo",
                        "CREDIT360_DEMO_ANALYSTE_LAST_NAME=Analyste",
                        "CREDIT360_DEMO_ANALYSTE_REGISTRATION=DEMO-ANALYSTE",
                        "CREDIT360_DEMO_ANALYSTE_FUNCTION=Analyste",
                        "CREDIT360_DEMO_RESPONSABLE_EMAIL=responsable@credit360.ma",
                        "CREDIT360_DEMO_RESPONSABLE_FIRST_NAME=Demo",
                        "CREDIT360_DEMO_RESPONSABLE_LAST_NAME=Responsable",
                        "CREDIT360_DEMO_RESPONSABLE_REGISTRATION=DEMO-RESPONSABLE",
                        "CREDIT360_DEMO_RESPONSABLE_FUNCTION=Responsable",
                        "CREDIT360_DEMO_ADMINISTRATEUR_EMAIL=admin@credit360.ma",
                        "CREDIT360_DEMO_ADMINISTRATEUR_FIRST_NAME=Demo",
                        "CREDIT360_DEMO_ADMINISTRATEUR_LAST_NAME=Administrateur",
                        "CREDIT360_DEMO_ADMINISTRATEUR_REGISTRATION=DEMO-ADMINISTRATEUR",
                        "CREDIT360_DEMO_ADMINISTRATEUR_FUNCTION=Administrateur");

        contextRunner.run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(context).hasSingleBean(PasswordEncoder.class);
            assertThat(context).doesNotHaveBean(SecurityFilterChain.class);
            assertThat(context).hasSingleBean(LocalAccountBootstrap.class);

            context.getBean(LocalAccountBootstrap.class).run(mock(ApplicationArguments.class));

            verify(context.getBean(UserRepository.class), times(4)).save(any(UserEntity.class));
        });
    }

    @Configuration(proxyBeanMethods = false)
    @org.springframework.context.annotation.Import({
            ma.credit360.config.SecurityConfig.class,
            ma.credit360.config.PasswordEncoderConfiguration.class})
    static class NonWebBootstrapConfiguration {
        @Bean
        UserRepository userRepository() {
            UserRepository repository = mock(UserRepository.class);
            when(repository.findByNormalizedEmail(anyString())).thenReturn(Optional.empty());
            when(repository.save(any(UserEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));
            return repository;
        }

        @Bean
        RoleRepository roleRepository() {
            RoleRepository repository = mock(RoleRepository.class);
            ACCOUNTS.keySet().forEach(role -> when(repository.findByRoleCodeAndActiveTrue(role))
                    .thenReturn(Optional.of(new RoleEntity(role, role))));
            return repository;
        }

        @Bean
        AuditService auditService() {
            return mock(AuditService.class);
        }

        @Bean
        LocalAccountBootstrap localAccountBootstrap(
                org.springframework.core.env.Environment environment,
                UserRepository users,
                RoleRepository roles,
                PasswordEncoder passwordEncoder,
                AuditService auditService) {
            return new LocalAccountBootstrap(environment, users, roles, passwordEncoder, auditService);
        }
    }
}
