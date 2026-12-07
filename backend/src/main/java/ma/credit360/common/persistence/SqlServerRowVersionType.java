package ma.credit360.common.persistence;

import java.io.Serializable;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.util.Arrays;
import org.hibernate.engine.spi.SharedSessionContractImplementor;
import org.hibernate.usertype.UserVersionType;

/**
 * Hibernate version type for SQL Server ROWVERSION, whose JDBC metadata type is BINARY.
 * SQL Server, not the application, generates the value on insert and update.
 */
public final class SqlServerRowVersionType implements UserVersionType<byte[]> {
    @Override
    public int getSqlType() {
        return Types.BINARY;
    }

    @Override
    public Class<byte[]> returnedClass() {
        return byte[].class;
    }

    @Override
    public boolean equals(byte[] left, byte[] right) {
        return Arrays.equals(left, right);
    }

    @Override
    public int hashCode(byte[] value) {
        return Arrays.hashCode(value);
    }

    @Override
    public int compare(byte[] left, byte[] right) {
        return Arrays.compareUnsigned(left, right);
    }

    @Override
    public byte[] nullSafeGet(ResultSet resultSet, int position,
            SharedSessionContractImplementor session, Object owner) throws SQLException {
        byte[] value = resultSet.getBytes(position);
        return value == null ? null : value.clone();
    }

    @Override
    public void nullSafeSet(PreparedStatement statement, byte[] value, int index,
            SharedSessionContractImplementor session) throws SQLException {
        if (value == null) statement.setNull(index, Types.BINARY);
        else statement.setBytes(index, value);
    }

    @Override
    public byte[] deepCopy(byte[] value) {
        return value == null ? null : value.clone();
    }

    @Override
    public boolean isMutable() {
        return true;
    }

    @Override
    public Serializable disassemble(byte[] value) {
        return deepCopy(value);
    }

    @Override
    public byte[] assemble(Serializable cached, Object owner) {
        return cached == null ? null : ((byte[]) cached).clone();
    }

    @Override
    public byte[] seed(SharedSessionContractImplementor session) {
        // This placeholder is never stored; the database supplies ROWVERSION on INSERT.
        return new byte[8];
    }

    @Override
    public byte[] next(byte[] current, SharedSessionContractImplementor session) {
        // The SQL Server generated value is re-read after each update via @Generated.
        return deepCopy(current);
    }
}
