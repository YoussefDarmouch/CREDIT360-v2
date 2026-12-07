package ma.credit360.modules.simulation.application;

import org.springframework.http.HttpStatus;

public class SimulationException extends RuntimeException {
    private final HttpStatus status;
    private final String code;

    public SimulationException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }
    public HttpStatus getStatus() { return status; }
    public String getCode() { return code; }
}
