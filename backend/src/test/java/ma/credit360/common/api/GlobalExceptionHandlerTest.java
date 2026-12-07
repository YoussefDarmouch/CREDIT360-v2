package ma.credit360.common.api;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.mock.web.MockHttpServletRequest;

class GlobalExceptionHandlerTest {
    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void returnsTheStandardValidationErrorShapeAndCorrelationId() {
        var target = new Object();
        var binding = new BeanPropertyBindingResult(target, "request");
        binding.addError(new FieldError("request", "amount", "must be positive"));
        var exception = new MethodArgumentNotValidException(null, binding);
        var request = new MockHttpServletRequest();
        request.addHeader("X-Correlation-Id", "phase01-test-1");

        var response = handler.handleValidation(exception, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).isEqualTo(
                new ApiError("VALIDATION_ERROR", "Request validation failed",
                        java.util.Map.of("amount", "must be positive"), "phase01-test-1"));
    }

    @Test
    void mapsMethodAuthorizationDenialTo403() {
        var response = handler.handleAccessDenied(new AccessDeniedException("denied"), new MockHttpServletRequest());

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(response.getBody().code()).isEqualTo("FORBIDDEN");
    }
}
