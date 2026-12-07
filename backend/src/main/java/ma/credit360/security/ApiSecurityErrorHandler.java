package ma.credit360.security;

import java.io.IOException;
import java.util.Map;
import java.util.UUID;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import ma.credit360.common.api.ApiError;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Component
public class ApiSecurityErrorHandler implements AuthenticationEntryPoint, AccessDeniedHandler {
    private static final Logger log = LoggerFactory.getLogger(ApiSecurityErrorHandler.class);
    private final ObjectMapper objectMapper;

    public ApiSecurityErrorHandler(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response,
                         AuthenticationException exception) throws IOException {
        String reason = exception instanceof OAuth2AuthenticationException oauthException
                ? oauthException.getError().getDescription()
                : exception.getClass().getSimpleName();
        log.debug("Authentication rejected for {} {}: {}", request.getMethod(), request.getRequestURI(), reason);
        write(response, request, HttpServletResponse.SC_UNAUTHORIZED,
                "UNAUTHENTICATED", "Authentication is required");
    }

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response,
                       AccessDeniedException exception) throws IOException {
        log.debug("Authorization denied for {} {} ({})", request.getMethod(), request.getRequestURI(),
                exception.getClass().getSimpleName());
        write(response, request, HttpServletResponse.SC_FORBIDDEN,
                "FORBIDDEN", "Access is not allowed");
    }

    private void write(HttpServletResponse response, HttpServletRequest request,
                       int status, String code, String message) throws IOException {
        String suppliedId = request.getHeader("X-Correlation-Id");
        String correlationId = suppliedId != null && suppliedId.matches("[A-Za-z0-9._-]{1,80}")
                ? suppliedId
                : UUID.randomUUID().toString();
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setHeader("X-Correlation-Id", correlationId);
        objectMapper.writeValue(response.getOutputStream(),
                new ApiError(code, message, Map.of(), correlationId));
    }
}
