@Impaye
Feature: Impaye — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-042 @T-042-01
  Scenario: Détecter retards — nominal
    Given Échéance non réglée et date de référence
    And un acteur autorisé (Système)
    When il exécute "JOB detection-impayes"
    Then Alerte unique par épisode, niveau recalculé

  @UC-042 @T-042-02
  Scenario: Détecter retards — alternative ou erreur
    Given le cas alternatif suivant : Paiement intégral
    When il exécute "JOB detection-impayes"
    Then Paiement intégral: aucune nouvelle alerte, régularisation si ouverte

  @UC-043 @T-043-01
  Scenario: Consulter impayés — nominal
    Given Périmètre autorisé
    And un acteur autorisé (C A R M)
    When il exécute "GET /impayes"
    Then Liste et jours de retard

  @UC-043 @T-043-02
  Scenario: Consulter impayés — alternative ou erreur
    Given le cas alternatif suivant : Alerte hors périmètre exclue
    When il exécute "GET /impayes"
    Then Alerte hors périmètre exclue

  @UC-043 @T-043-03
  Scenario: Consulter impayés — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /impayes"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-044 @T-044-01
  Scenario: Enregistrer action recouvrement — nominal
    Given Alerte ouverte, action autorisée, motif
    And un acteur autorisé (C R M)
    When il exécute "POST /impayes/{id}/actions"
    Then Action historisée; PDF brouillon si mise en demeure

  @UC-044 @T-044-02
  Scenario: Enregistrer action recouvrement — alternative ou erreur
    Given le cas alternatif suivant : Alerte régularisée
    When il exécute "POST /impayes/{id}/actions"
    Then Alerte régularisée: 409

  @UC-044 @T-044-03
  Scenario: Enregistrer action recouvrement — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /impayes/{id}/actions"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
