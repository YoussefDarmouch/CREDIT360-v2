package ma.credit360.common.api;

import java.util.Map;

public record ApiError(String code, String message, Map<String, String> fieldErrors, String correlationId) {
    public ApiError {
        fieldErrors = fieldErrors == null ? Map.of() : Map.copyOf(fieldErrors);
    }
}
