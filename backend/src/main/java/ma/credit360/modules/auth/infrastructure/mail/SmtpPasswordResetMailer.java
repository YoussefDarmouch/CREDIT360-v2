package ma.credit360.modules.auth.infrastructure.mail;

import ma.credit360.modules.auth.application.PasswordResetMailer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
public class SmtpPasswordResetMailer implements PasswordResetMailer {
    private final JavaMailSender mailSender;
    private final String from;

    public SmtpPasswordResetMailer(JavaMailSender mailSender,
                                   @Value("${CREDIT360_SMTP_FROM:credit360-local@localhost}") String from) {
        this.mailSender = mailSender;
        this.from = from;
    }

    @Override
    public void send(String destination, String resetUrl) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(destination);
        message.setSubject("Réinitialisation de votre mot de passe CRÉDIT 360°");
        message.setText("Pour réinitialiser votre mot de passe, utilisez ce lien à usage unique :\n\n"
                + resetUrl + "\n\nSi vous n'avez pas demandé cette réinitialisation, ignorez ce message.");
        mailSender.send(message);
    }
}
