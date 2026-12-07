package ma.credit360.modules.admin.infrastructure.persistence.entity;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Types;
import java.util.List;
import ma.credit360.modules.auth.infrastructure.persistence.entity.RoleEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PersonEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.PermissionEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserEntity;
import ma.credit360.modules.auth.infrastructure.persistence.entity.UserPermissionEntity;
import org.hibernate.boot.Metadata;
import org.hibernate.boot.MetadataSources;
import org.hibernate.boot.registry.StandardServiceRegistry;
import org.hibernate.boot.registry.StandardServiceRegistryBuilder;
import org.hibernate.mapping.BasicValue;
import org.hibernate.mapping.Column;
import org.hibernate.mapping.PersistentClass;
import org.junit.jupiter.api.Test;

class HibernateRowVersionMappingTest {
    @Test
    void hibernateResolvesAllSqlServerRowVersionsAsGeneratedBinaryVersions() {
        StandardServiceRegistry registry = new StandardServiceRegistryBuilder()
                .applySetting("hibernate.dialect", "org.hibernate.dialect.SQLServerDialect")
                .applySetting("hibernate.boot.allow_jdbc_metadata_access", "false")
                .build();
        try {
            Metadata metadata = new MetadataSources(registry)
                    .addAnnotatedClass(RoleEntity.class)
                    .addAnnotatedClass(PermissionEntity.class)
                    .addAnnotatedClass(UserPermissionEntity.class)
                    .addAnnotatedClass(UserEntity.class)
                    .addAnnotatedClass(PersonEntity.class)
                    .addAnnotatedClass(CreditProductEntity.class)
                    .addAnnotatedClass(FinancialAuthorizationEntity.class)
                    .addAnnotatedClass(SystemParameterEntity.class)
                    .buildMetadata();

            for (Class<?> entityType : List.of(UserEntity.class, UserPermissionEntity.class, PersonEntity.class, CreditProductEntity.class, FinancialAuthorizationEntity.class,
                    SystemParameterEntity.class)) {
                PersistentClass entity = metadata.getEntityBinding(entityType.getName());
                BasicValue version = (BasicValue) entity.getVersion().getValue();

                assertThat(version.getResolution().getJdbcMapping().getJdbcType().getDefaultSqlTypeCode())
                        .as("effective JDBC type for %s.row_version", entity.getTable().getName())
                        .isEqualTo(Types.BINARY);
                assertThat(((Column) version.getColumn()).getSqlType()).isEqualTo("rowversion");
                assertThat(version.getColumnInsertability()).containsExactly(false);
                assertThat(version.getColumnUpdateability()).containsExactly(false);
                assertThat(entity.isVersioned()).isTrue();
            }
        } finally {
            StandardServiceRegistryBuilder.destroy(registry);
        }
    }
}
