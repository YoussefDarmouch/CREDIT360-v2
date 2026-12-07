package ma.credit360.modules.credit.api.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public record GuaranteeDto(long id, String applicationReference, String type, String designation, String status,
        BigDecimal estimatedValue, LocalDate assessedOn, String observations, BigDecimal securedAmount,
        String registrationReference, LocalDate registeredOn, boolean required, boolean constitutionConfirmed,
        List<GuaranteeDocumentDto> documents, List<GuaranteeHistoryDto> history, String version) {
    public record GuaranteeDocumentDto(String fileId, String name, String type, OffsetDateTime uploadedAt) { }
    public record GuaranteeHistoryDto(String event, String detail, OffsetDateTime occurredAt) { }
}
