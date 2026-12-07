package ma.credit360.modules.dossier.infrastructure.persistence.repository;

import java.util.UUID;
import ma.credit360.modules.dossier.infrastructure.persistence.entity.StoredFileEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoredFileRepository extends JpaRepository<StoredFileEntity, UUID> { }
