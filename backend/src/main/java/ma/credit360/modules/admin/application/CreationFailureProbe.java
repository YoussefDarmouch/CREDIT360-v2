package ma.credit360.modules.admin.application;

import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

/** Test-profile-only failpoint that proves database rollback after flushed permission rows. */
@Component
public class CreationFailureProbe {
    private final boolean enabled;

    public CreationFailureProbe(Environment environment) {
        this.enabled = environment.acceptsProfiles(Profiles.of("test"))
                && environment.getProperty("credit360.test.fail-after-user-permission-save", Boolean.class, false);
    }

    public void afterSave() {
        if (enabled) throw new IllegalStateException("Configured integration rollback probe");
    }
}
