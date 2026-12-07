package ma.credit360.modules.admin.infrastructure.persistence.entity;

import static org.assertj.core.api.Assertions.assertThat;

import java.lang.reflect.Field;
import jakarta.persistence.Column;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.junit.jupiter.api.Test;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PasswordResetTokenEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.SessionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;

class FinancialAuthorizationEntityMappingTest {
    @Test
    void mapsCurrencyCodeAsSqlServerCharThree() throws Exception {
        Field field = FinancialAuthorizationEntity.class.getDeclaredField("currencyCode");
        JdbcTypeCode jdbcType = field.getAnnotation(JdbcTypeCode.class);
        Column column = field.getAnnotation(Column.class);

        assertThat(jdbcType).isNotNull();
        assertThat(jdbcType.value()).isEqualTo(SqlTypes.CHAR);
        assertThat(column.length()).isEqualTo(3);
        assertThat(column.columnDefinition()).isEqualTo("char(3)");
    }

    @Test
    void mapsSqlServerFixedBinaryColumnsWithJdbcBinary() throws Exception {
        assertBinaryMapping(SessionEntity.class, "tokenDigest", 32);
        assertBinaryMapping(PasswordResetTokenEntity.class, "tokenDigest", 32);
    }

    private void assertBinaryMapping(Class<?> entityType, String fieldName, int expectedLength) throws Exception {
        Field field = entityType.getDeclaredField(fieldName);
        assertThat(field.getAnnotation(JdbcTypeCode.class).value()).isEqualTo(SqlTypes.BINARY);
        assertThat(field.getAnnotation(Column.class).length()).isEqualTo(expectedLength);
    }
}
