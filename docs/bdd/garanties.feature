Feature: Garanties de dossier et mainlevée — choix de conception PFE

  Scenario: Le conseiller propose une hypothèque sans rendre le produit obligatoire
    Given un conseiller propriétaire d'un dossier en constitution
    When il propose une garantie HYPOTHEQUE avec ses justificatifs dédiés
    Then la proposition et l'historique sont enregistrés avec le dossier
    And aucune garantie n'est exigée automatiquement par le produit

  Scenario: Une garantie exigée bloque la mise en place sans preuve documentaire
    Given une décision de validation prise par un décideur habilité qui exige un montant garanti
    And la garantie a été évaluée et reliée à cette décision
    When la mise en place est tentée avant la confirmation documentaire du responsable
    Then l'opération est refusée sans créer de crédit ni d'échéancier
    When le responsable confirme la référence, la date et le justificatif de constitution
    Then la mise en place rattache la garantie au crédit une seule fois
    And l'état indique une confirmation documentaire PFE, sans vérification juridique

  Scenario: La clôture ouvre un suivi de mainlevée sans auto-validation
    Given un crédit soldé portant une garantie active
    When le crédit est clôturé
    Then un suivi automatique de mainlevée est ouvert de manière idempotente
    And une demande manuelle existante n'est pas dupliquée
    And l'acteur de clôture ne peut pas décider sa propre demande

  Scenario: La radiation externe est uniquement documentée après certificat
    Given un certificat de mainlevée délivré
    When le responsable ou l'administrateur autorisé fournit la référence, la date et le justificatif externe
    Then le suivi documentaire est historisé
    And aucune radiation juridique n'est exécutée par le système