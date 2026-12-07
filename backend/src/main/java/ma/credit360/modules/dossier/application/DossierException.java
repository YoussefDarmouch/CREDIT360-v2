package ma.credit360.modules.dossier.application;

import org.springframework.http.HttpStatus;

public class DossierException extends RuntimeException {
    private final HttpStatus status;
    private final String code;
    public DossierException(HttpStatus status, String code, String message) {
        super(message); this.status = status; this.code = code;
    }
    public HttpStatus getStatus() { return status; }
    public String getCode() { return code; }
}
