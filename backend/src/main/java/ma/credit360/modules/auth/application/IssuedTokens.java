package ma.credit360.modules.auth.application;

import ma.credit360.modules.auth.api.dto.AuthResponse;

public record IssuedTokens(AuthResponse response, String refreshToken) { }
