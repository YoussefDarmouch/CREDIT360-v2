package ma.credit360.modules.credit.api.dto;

import java.time.OffsetDateTime;
import java.util.List;

public record SignatureStatusDto(long contractDocumentId, int contractRevision, String contractSha256, boolean allSigned,
        List<SignerStatus> signers) {
    public record SignerStatus(String signerType, boolean signed, OffsetDateTime signedAt) { }
}
