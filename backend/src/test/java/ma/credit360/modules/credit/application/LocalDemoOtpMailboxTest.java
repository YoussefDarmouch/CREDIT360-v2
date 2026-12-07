package ma.credit360.modules.credit.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.UUID;
import ma.credit360.modules.credit.api.dto.OtpChallengeDto;
import ma.credit360.modules.dossier.application.DossierException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.api.condition.EnabledOnOs;
import org.junit.jupiter.api.condition.OS;

class LocalDemoOtpMailboxTest {
    @TempDir Path tempDir;

    @Test
    void storesEncryptedCodeAndAllowsOnlyOneLocalRetrieval() throws Exception {
        LocalDemoOtpMailbox mailbox = new LocalDemoOtpMailbox(tempDir.resolve("otp-outbox").toString());
        UUID challengeId = UUID.randomUUID();
        String code = "384271";
        mailbox.store(challengeId, code, OffsetDateTime.now(ZoneOffset.UTC).plusMinutes(5));

        byte[] stored = Files.readAllBytes(tempDir.resolve("otp-outbox").resolve(challengeId + ".otp"));
        assertThat(new String(stored, StandardCharsets.US_ASCII)).doesNotContain(code);
        assertThat(mailbox.consume(challengeId)).isEqualTo(code);
        assertThatThrownBy(() -> mailbox.consume(challengeId))
                .isInstanceOfSatisfying(DossierException.class,
                        error -> assertThat(error.getCode()).isEqualTo("OTP_LOCAL_ENTRY_UNAVAILABLE"));
    }

    @Test
    void expiresAndDeletesLocalOtpWithoutReturningIt() {
        LocalDemoOtpMailbox mailbox = new LocalDemoOtpMailbox(tempDir.resolve("expired-outbox").toString());
        UUID challengeId = UUID.randomUUID();
        mailbox.store(challengeId, "384271", OffsetDateTime.now(ZoneOffset.UTC).minusSeconds(1));

        assertThatThrownBy(() -> mailbox.consume(challengeId))
                .isInstanceOfSatisfying(DossierException.class,
                        error -> assertThat(error.getCode()).isEqualTo("OTP_EXPIRED"));
        assertThat(Files.exists(tempDir.resolve("expired-outbox").resolve(challengeId + ".otp"))).isFalse();
    }

    @Test
    void apiChallengeDtoHasNoOtpCodeComponent() {
        assertThat(Arrays.stream(OtpChallengeDto.class.getRecordComponents()).map(component -> component.getName()))
                .containsExactly("challengeId", "expiresAt", "deliveryMode");
    }

    @Test
    @EnabledOnOs(OS.WINDOWS)
    void powershellRetrieverConsumesTheSameEncryptedMailboxEntry() throws Exception {
        Path outbox = tempDir.resolve("powershell-outbox");
        LocalDemoOtpMailbox mailbox = new LocalDemoOtpMailbox(outbox.toString());
        UUID challengeId = UUID.randomUUID();
        mailbox.store(challengeId, "847203", OffsetDateTime.now(ZoneOffset.UTC).plusMinutes(5));
        Path script = Path.of("..", "infrastructure", "sqlserver", "Get-Credit360DemoOtp.ps1").toAbsolutePath();

        Process process = new ProcessBuilder("powershell.exe", "-NoProfile", "-File", script.toString(),
                "-ChallengeId", challengeId.toString(), "-Directory", outbox.toString())
                .redirectErrorStream(true).start();
        String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
        assertThat(process.waitFor()).as(output).isZero();
        assertThat(output).isEqualTo("847203");
        assertThatThrownBy(() -> mailbox.consume(challengeId))
                .isInstanceOfSatisfying(DossierException.class,
                        error -> assertThat(error.getCode()).isEqualTo("OTP_LOCAL_ENTRY_UNAVAILABLE"));
    }
}
