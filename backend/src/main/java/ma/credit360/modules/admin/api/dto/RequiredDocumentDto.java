package ma.credit360.modules.admin.api.dto;

public record RequiredDocumentDto(Long id, String productCode, String label, boolean required,
        int displayOrder, boolean active, int version) { }
