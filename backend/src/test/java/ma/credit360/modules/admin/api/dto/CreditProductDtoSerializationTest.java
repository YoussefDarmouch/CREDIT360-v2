package ma.credit360.modules.admin.api.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class CreditProductDtoSerializationTest {
    private final ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();

    @Test
    void serializesFinancialBigDecimalsAsExactDecimalStrings() throws Exception {
        CreditProductDto product = new CreditProductDto("DEMO_AUTO", "Crédit automobile démo", "AUTO",
                new BigDecimal("5.500000"), new BigDecimal("10000.00"), new BigDecimal("800000.00"),
                12, 84, true, 1, OffsetDateTime.of(2026, 12, 4, 0, 0, 0, 0, ZoneOffset.UTC));

        var json = mapper.readTree(mapper.writeValueAsBytes(product));

        assertThat(json.get("annualRate").isTextual()).isTrue();
        assertThat(json.get("annualRate").asText()).isEqualTo("5.500000");
        assertThat(json.get("minAmount").asText()).isEqualTo("10000.00");
        assertThat(json.get("maxAmount").asText()).isEqualTo("800000.00");
    }
}
