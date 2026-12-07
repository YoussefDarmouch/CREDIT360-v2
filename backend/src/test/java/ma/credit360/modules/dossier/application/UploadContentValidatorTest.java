package ma.credit360.modules.dossier.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class UploadContentValidatorTest {
    private final UploadContentValidator validator = new UploadContentValidator();

    @Test
    void acceptsSupportedTypesOnlyWhenExtensionMatchesDetectedContent() {
        assertThat(validator.validate("identity.PDF", "%PDF-1.7".getBytes(StandardCharsets.US_ASCII)).mediaType())
                .isEqualTo("application/pdf");
        assertThat(validator.validate("identity.jpg", new byte[] {(byte) 0xff, (byte) 0xd8, (byte) 0xff}).mediaType())
                .isEqualTo("image/jpeg");
        assertThat(validator.validate("identity.png", new byte[] {(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a}).mediaType())
                .isEqualTo("image/png");
    }

    @Test
    void rejectsMismatchedExtensionEmptyAndOversizedContent() {
        assertThatThrownBy(() -> validator.validate("document.jpg", "%PDF-1.7".getBytes(StandardCharsets.US_ASCII)))
                .isInstanceOf(DossierException.class).hasMessageContaining("extension");
        assertThatThrownBy(() -> validator.validate("document.pdf", new byte[0]))
                .isInstanceOf(DossierException.class);
        assertThatThrownBy(() -> validator.validate("document.pdf", new byte[(int) UploadContentValidator.MAX_BYTES + 1]))
                .isInstanceOf(DossierException.class).hasMessageContaining("5 Mio");
    }

    @Test
    void stripsClientSuppliedPathFromStoredFilename() {
        assertThat(validator.validate("../../private/identity.pdf", "%PDF-1.7".getBytes(StandardCharsets.US_ASCII))
                .originalName()).isEqualTo("identity.pdf");
    }
}
