package ma.credit360.modules.credit.api.dto;

import java.time.OffsetDateTime;
public record GuaranteeDocumentDto(String fileId,String name,String type,OffsetDateTime uploadedAt) { }
