package ma.credit360.modules.auth.api.dto;

public record AuthResponse(String accessToken, String tokenType, long expiresIn, AuthUserDto user) { }
