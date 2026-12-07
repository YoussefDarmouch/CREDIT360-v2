@Document
Feature: Document — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-034 @T-034-01
  Scenario: Préparer contrat — nominal
    Given ACCEPTE et décision valide
    And un acteur autorisé (C R M)
    When il exécute "POST /dossiers/{ref}/contrat"
    Then Contrat PDF versionné et empreinte enregistrée

  @UC-034 @T-034-02
  Scenario: Préparer contrat — alternative ou erreur
    Given le cas alternatif suivant : Dossier non accepté
    When il exécute "POST /dossiers/{ref}/contrat"
    Then Dossier non accepté: 409

  @UC-034 @T-034-03
  Scenario: Préparer contrat — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/contrat"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
