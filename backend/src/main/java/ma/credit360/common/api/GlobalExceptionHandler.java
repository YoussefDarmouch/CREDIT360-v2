package ma.credit360.common.api;

import java.util.Map;
import java.util.UUID;
import ma.credit360.modules.auth.application.AuthException;
import ma.credit360.modules.admin.application.AdminException;
import ma.credit360.modules.client.application.ClientException;
import ma.credit360.modules.simulation.application.SimulationException;
import ma.credit360.modules.dossier.application.DossierException;
import java.util.stream.Collectors;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiError> handleAccessDenied(AccessDeniedException exception, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(error("FORBIDDEN", "Access is not allowed", Map.of(), request));
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ApiError> handleAuthentication(AuthenticationException exception, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(error("UNAUTHENTICATED", "Authentication is required", Map.of(), request));
    }

    @ExceptionHandler(AuthException.class)
    public ResponseEntity<ApiError> handleAuthException(AuthException exception, HttpServletRequest request) {
        String suppliedId = request.getHeader("X-Correlation-Id");
        String correlationId = suppliedId != null && suppliedId.matches("[A-Za-z0-9._-]{1,80}")
                ? suppliedId : UUID.randomUUID().toString();
        return ResponseEntity.status(exception.getStatus())
                .body(new ApiError(exception.getCode(), exception.getMessage(), Map.of(), correlationId));
    }

    @ExceptionHandler(AdminException.class)
    public ResponseEntity<ApiError> handleAdminException(AdminException exception, HttpServletRequest request) {
        return ResponseEntity.status(exception.getStatus())
                .body(error(exception.getCode(), exception.getMessage(), Map.of(), request));
    }

    @ExceptionHandler(ClientException.class)
    public ResponseEntity<ApiError> handleClientException(ClientException exception, HttpServletRequest request) {
        return ResponseEntity.status(exception.getStatus())
                .body(error(exception.getCode(), exception.getMessage(), Map.of(), request));
    }

    @ExceptionHandler(SimulationException.class)
    public ResponseEntity<ApiError> handleSimulationException(SimulationException exception, HttpServletRequest request) {
        return ResponseEntity.status(exception.getStatus())
                .body(error(exception.getCode(), exception.getMessage(), Map.of(), request));
    }

    @ExceptionHandler(DossierException.class)
    public ResponseEntity<ApiError> handleDossierException(DossierException exception, HttpServletRequest request) {
        return ResponseEntity.status(exception.getStatus())
                .body(error(exception.getCode(), exception.getMessage(), Map.of(), request));
    }

    @ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
    public ResponseEntity<ApiError> handleUploadTooLarge(Exception exception, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .body(error("FILE_TOO_LARGE", "Le fichier dépasse la taille maximale autorisée de 5 Mio.", Map.of(), request));
    }

    @ExceptionHandler({DataIntegrityViolationException.class, ObjectOptimisticLockingFailureException.class})
    public ResponseEntity<ApiError> handleConflict(RuntimeException exception, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(error("CONCURRENT_OR_DUPLICATE_CHANGE", "La modification entre en conflit avec les données actuelles.", Map.of(), request));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleValidation(
            MethodArgumentNotValidException exception, HttpServletRequest request) {
        Map<String, String> fieldErrors = exception.getBindingResult().getFieldErrors().stream()
                .collect(Collectors.toMap(
                        FieldError::getField,
                        error -> error.getDefaultMessage() == null ? "Invalid value" : error.getDefaultMessage(),
                        (first, ignored) -> first));
        return ResponseEntity.badRequest().body(error("VALIDATION_ERROR", "Request validation failed", fieldErrors, request));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleUnexpected(Exception exception, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(error("INTERNAL_ERROR", "An unexpected error occurred", Map.of(), request));
    }

    private ApiError error(String code, String message, Map<String, String> fields, HttpServletRequest request) {
        String suppliedId = request.getHeader("X-Correlation-Id");
        String correlationId = suppliedId != null && suppliedId.matches("[A-Za-z0-9._-]{1,80}")
                ? suppliedId
                : UUID.randomUUID().toString();
        return new ApiError(code, message, fields, correlationId);
    }
}
