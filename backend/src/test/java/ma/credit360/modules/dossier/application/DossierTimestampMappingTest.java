package ma.credit360.modules.dossier.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import microsoft.sql.DateTimeOffset;
import org.junit.jupiter.api.Test;

class DossierTimestampMappingTest {
    @Test
    void preservesDateTimeOffsetPrecisionAndOffset() {
        OffsetDateTime expected = OffsetDateTime.of(2026, 12, 5, 14, 27, 38, 123456700,
                ZoneOffset.ofHoursMinutes(5, 45));

        OffsetDateTime actual = DossierService.toOffsetDateTime(DateTimeOffset.valueOf(expected));

        assertThat(actual).isEqualTo(expected);
    }
}
