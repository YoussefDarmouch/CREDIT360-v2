package ma.credit360.modules.credit.api.dto;

import java.time.OffsetDateTime;

public record ReleaseDto(long id, String reference, long collateralId, String creditReference,
        String status, String reason, OffsetDateTime createdAt, OffsetDateTime decidedAt, boolean certificateAvailable,
        OffsetDateTime deliveredAt, String triggerSource, String radiationStatus, String radiationReference, java.time.LocalDate radiationOn,
        String clientName, String collateralType, String collateralDescription, String collateralStatus) {
    public ReleaseDto(long id,String reference,long collateralId,String creditReference,String status,String reason,
            OffsetDateTime createdAt,OffsetDateTime decidedAt,boolean certificateAvailable) {
        this(id,reference,collateralId,creditReference,status,reason,createdAt,decidedAt,certificateAvailable,null,"MANUELLE","NON_RENSEIGNEE",null,null,"","","","");
    }
    public ReleaseDto(long id, String reference, long collateralId, String creditReference,
            String status, String reason, OffsetDateTime createdAt, OffsetDateTime decidedAt, boolean certificateAvailable,
            OffsetDateTime deliveredAt, String triggerSource, String radiationStatus, String radiationReference, java.time.LocalDate radiationOn) {
        this(id, reference, collateralId, creditReference, status, reason, createdAt, decidedAt, certificateAvailable,
                deliveredAt, triggerSource, radiationStatus, radiationReference, radiationOn, "", "", "", "");
    }
}
