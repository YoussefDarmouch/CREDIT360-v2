@Analyse
Feature: Analyse — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-020 @T-020-01
  Scenario: Voir file analyse — nominal
    Given Permission ANALYSE_LIRE
    And un acteur autorisé (A R M)
    When il exécute "GET /analyses/a-traiter"
    Then Dossiers EN_ANALYSE non affectés

  @UC-020 @T-020-02
  Scenario: Voir file analyse — alternative ou erreur
    Given le cas alternatif suivant : Conseiller
    When il exécute "GET /analyses/a-traiter"
    Then Conseiller: 403

  @UC-020 @T-020-03
  Scenario: Voir file analyse — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /analyses/a-traiter"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-021 @T-021-01
  Scenario: Prendre en charge — nominal
    Given EN_ANALYSE sans affectation
    And un acteur autorisé (A R M)
    When il exécute "POST /dossiers/{ref}/prendre-en-charge"
    Then EN_COURS, analyste affecté

  @UC-021 @T-021-02
  Scenario: Prendre en charge — alternative ou erreur
    Given le cas alternatif suivant : Deux prises simultanées
    When il exécute "POST /dossiers/{ref}/prendre-en-charge"
    Then Deux prises simultanées: une réussite, autre 409

  @UC-021 @T-021-03
  Scenario: Prendre en charge — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/prendre-en-charge"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-022 @T-022-01
  Scenario: Libérer dossier — nominal
    Given EN_COURS et analyste affecté ou superviseur habilité
    And un acteur autorisé (A R M)
    When il exécute "POST /dossiers/{ref}/liberer"
    Then EN_ANALYSE, affectation retirée

  @UC-022 @T-022-02
  Scenario: Libérer dossier — alternative ou erreur
    Given le cas alternatif suivant : Analyste non affecté
    When il exécute "POST /dossiers/{ref}/liberer"
    Then Analyste non affecté: 403

  @UC-022 @T-022-03
  Scenario: Libérer dossier — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/liberer"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-023 @T-023-01
  Scenario: Enregistrer analyse — nominal
    Given EN_COURS, analyste affecté
    And un acteur autorisé (A R M)
    When il exécute "PUT /dossiers/{ref}/analyse"
    Then Calcul financier et observations enregistrés

  @UC-023 @T-023-02
  Scenario: Enregistrer analyse — alternative ou erreur
    Given le cas alternatif suivant : Analyse par utilisateur non affecté
    When il exécute "PUT /dossiers/{ref}/analyse"
    Then Analyse par utilisateur non affecté: 403

  @UC-023 @T-023-03
  Scenario: Enregistrer analyse — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "PUT /dossiers/{ref}/analyse"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-024 @T-024-01
  Scenario: Terminer analyse — nominal
    Given EN_COURS et analyse complète
    And un acteur autorisé (A R M)
    When il exécute "POST /dossiers/{ref}/analyse/terminer"
    Then Analyse figée, EN_ATTENTE_DECISION

  @UC-024 @T-024-02
  Scenario: Terminer analyse — alternative ou erreur
    Given le cas alternatif suivant : Données manquantes
    When il exécute "POST /dossiers/{ref}/analyse/terminer"
    Then Données manquantes: 409

  @UC-024 @T-024-03
  Scenario: Terminer analyse — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/analyse/terminer"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
