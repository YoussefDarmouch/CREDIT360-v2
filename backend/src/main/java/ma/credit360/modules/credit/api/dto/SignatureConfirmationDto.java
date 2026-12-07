package ma.credit360.modules.credit.api.dto;

public record SignatureConfirmationDto(boolean confirmed, String errorCode, boolean allSigned) { }
