@Credit
Feature: Credit — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-037 @T-037-01
  Scenario: Mettre en place — nominal
    Given SIGNE, trois signatures courantes et clé idempotence
    And un acteur autorisé (C R M)
    When il exécute "POST /dossiers/{ref}/mise-en-place"
    Then Opération enregistrée; MIS_EN_PLACE seulement après confirmation

  @UC-037 @T-037-02
  Scenario: Mettre en place — alternative ou erreur
    Given le cas alternatif suivant : Signature manquante
    When il exécute "POST /dossiers/{ref}/mise-en-place"
    Then Signature manquante: 409; rejeu même clé: même opération

  @UC-037 @T-037-03
  Scenario: Mettre en place — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/mise-en-place"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-038 @T-038-01
  Scenario: Consulter crédits — nominal
    Given Périmètre autorisé
    And un acteur autorisé (C A R M)
    When il exécute "GET /credits"
    Then Liste des crédits et soldes

  @UC-038 @T-038-02
  Scenario: Consulter crédits — alternative ou erreur
    Given le cas alternatif suivant : Crédit hors périmètre exclu
    When il exécute "GET /credits"
    Then Crédit hors périmètre exclu

  @UC-038 @T-038-03
  Scenario: Consulter crédits — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /credits"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-039 @T-039-01
  Scenario: Consulter échéancier — nominal
    Given Crédit accessible
    And un acteur autorisé (C A R M)
    When il exécute "GET /credits/{ref}/echeances"
    Then Échéancier et montants restant dus

  @UC-039 @T-039-02
  Scenario: Consulter échéancier — alternative ou erreur
    Given le cas alternatif suivant : Crédit tiers conseiller
    When il exécute "GET /credits/{ref}/echeances"
    Then Crédit tiers conseiller: 403

  @UC-039 @T-039-03
  Scenario: Consulter échéancier — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /credits/{ref}/echeances"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-041 @T-041-01
  Scenario: Clôturer crédit — nominal
    Given Toutes obligations réglées, aucune opération en attente
    And un acteur autorisé (R M)
    When il exécute "POST /credits/{ref}/cloturer"
    Then Crédit SOLDE, dossier SOLDE

  @UC-041 @T-041-02
  Scenario: Clôturer crédit — alternative ou erreur
    Given le cas alternatif suivant : Solde restant >0
    When il exécute "POST /credits/{ref}/cloturer"
    Then Solde restant >0: 409

  @UC-041 @T-041-03
  Scenario: Clôturer crédit — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /credits/{ref}/cloturer"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
