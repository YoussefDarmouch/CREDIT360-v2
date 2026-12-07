package ma.credit360.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.env.PropertySource;
import org.springframework.boot.env.YamlPropertySourceLoader;

class DemoCatalogFlywayProfileTest {
    private final YamlPropertySourceLoader loader = new YamlPropertySourceLoader();

    @Test
    void demoMigrationLocationIsEnabledOnlyForDevelopmentAndTests() throws Exception {
        assertThat(locations("application-dev.yml"))
                .isEqualTo("classpath:db/migration,classpath:db/demo-migration");
        assertThat(locations("application-test.yml"))
                .isEqualTo("classpath:db/migration,classpath:db/demo-migration");
        assertThat(locations("application-prod.yml"))
                .isEqualTo("classpath:db/migration");
    }

    private String locations(String profileFile) throws Exception {
        PropertySource<?> source = loader.load(profileFile, new ClassPathResource(profileFile)).getFirst();
        return source.getProperty("spring.flyway.locations").toString();
    }
}
