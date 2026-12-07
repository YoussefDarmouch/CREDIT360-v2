package ma.credit360.modules.auth.api;

import java.time.Duration;
import java.util.UUID;
import ma.credit360.modules.auth.api.dto.AuthResponse;
import ma.credit360.modules.auth.api.dto.AuthUserDto;
import ma.credit360.modules.auth.api.dto.ChangePasswordResponse;
import ma.credit360.modules.auth.api.dto.ForgotPasswordRequest;
import ma.credit360.modules.auth.api.dto.LoginRequest;
import ma.credit360.modules.auth.api.dto.PasswordChangeRequest;
import ma.credit360.modules.auth.api.dto.ResetPasswordRequest;
import ma.credit360.modules.auth.application.AuthService;
import ma.credit360.modules.auth.application.IssuedTokens;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import jakarta.validation.Valid;

@Validated
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private static final String REFRESH_COOKIE = "C360_REFRESH";
    private final AuthService authService;
    private final Duration refreshTtl;
    private final boolean secureCookie;

    public AuthController(AuthService authService,
                          @Value("${credit360.security.refresh-token-ttl:P7D}") Duration refreshTtl,
                          @Value("${credit360.security.cookie-secure:false}") boolean secureCookie) {
        this.authService = authService;
        this.refreshTtl = refreshTtl;
        this.secureCookie = secureCookie;
    }

    @GetMapping("/csrf")
    public CsrfResponse csrf(CsrfToken csrfToken) {
        return new CsrfResponse(csrfToken.getToken());
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return tokenResponse(authService.login(request.email(), request.password()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(@CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken) {
        return tokenResponse(authService.refresh(refreshToken));
    }

    @PostMapping("/logout")
    @PreAuthorize("hasAuthority('UC-002')")
    public ResponseEntity<Void> logout(@AuthenticationPrincipal Jwt jwt) {
        authService.logout(Long.valueOf(jwt.getSubject()), UUID.fromString(jwt.getClaimAsString("sid")));
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, clearRefreshCookie().toString()).build();
    }

    @GetMapping("/me")
    @PreAuthorize("hasAuthority('UC-005')")
    public AuthUserDto profile(@AuthenticationPrincipal Jwt jwt) {
        return authService.profile(Long.valueOf(jwt.getSubject()));
    }

    @PostMapping("/change-password")
    @PreAuthorize("hasAuthority('UC-006')")
    public ResponseEntity<Void> changePassword(@AuthenticationPrincipal Jwt jwt,
                                               @Valid @RequestBody PasswordChangeRequest request) {
        authService.changePassword(Long.valueOf(jwt.getSubject()), request.currentPassword(), request.newPassword());
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, clearRefreshCookie().toString()).build();
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Void> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        authService.requestPasswordReset(request.email());
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/reset-password")
    public ResponseEntity<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request.token(), request.newPassword());
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<AuthResponse> tokenResponse(IssuedTokens issuedTokens) {
        ResponseCookie cookie = ResponseCookie.from(REFRESH_COOKIE, issuedTokens.refreshToken())
                .httpOnly(true)
                .secure(secureCookie)
                .sameSite("Strict")
                .path("/api/v1/auth")
                .maxAge(refreshTtl)
                .build();
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, cookie.toString()).body(issuedTokens.response());
    }

    private ResponseCookie clearRefreshCookie() {
        return ResponseCookie.from(REFRESH_COOKIE, "")
                .httpOnly(true).secure(secureCookie).sameSite("Strict")
                .path("/api/v1/auth").maxAge(Duration.ZERO).build();
    }

    public record CsrfResponse(String token) { }
}
