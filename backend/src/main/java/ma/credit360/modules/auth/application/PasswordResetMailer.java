package ma.credit360.modules.auth.application;

public interface PasswordResetMailer {
    void send(String destination, String resetUrl);
}
