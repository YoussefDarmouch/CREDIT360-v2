package ma.credit360.modules.dossier.infrastructure.persistence.repository;

import java.util.List;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.ComplementRequirementEntity;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.ComplementRequirementId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ComplementRequirementRepository extends JpaRepository<ComplementRequirementEntity, ComplementRequirementId> {
    List<ComplementRequirementEntity> findByIdComplementId(Long complementId);
}
