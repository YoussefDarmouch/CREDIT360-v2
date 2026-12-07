package ma.credit360.modules.dossier.api.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CreateApplicationRequest(@NotNull @Positive Long clientId, @NotNull @Positive Long simulationId,
        @Size(max=20) List<@Valid ProposedGuarantee> guarantees) {
    public CreateApplicationRequest(Long clientId,Long simulationId){this(clientId,simulationId,List.of());}
    public CreateApplicationRequest { guarantees=guarantees==null?List.of():List.copyOf(guarantees); }
    public record ProposedGuarantee(@jakarta.validation.constraints.Pattern(regexp="HYPOTHEQUE|GAGE") String type,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max=1000) String designation) { }
}
