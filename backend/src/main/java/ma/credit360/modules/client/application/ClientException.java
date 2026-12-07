package ma.credit360.modules.client.application;

import org.springframework.http.HttpStatus;

public class ClientException extends RuntimeException {
    private final HttpStatus status;
    private final String code;

    public ClientException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public HttpStatus getStatus() { return status; }
    public String getCode() { return code; }
}
