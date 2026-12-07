@Dashboard
Feature: Dashboard — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-060 @T-060-01
  Scenario: Consulter indicateurs — nominal
    Given Périmètre autorisé
    And un acteur autorisé (C A R M)
    When il exécute "GET /dashboard"
    Then Agrégats calculés sur données accessibles

  @UC-060 @T-060-02
  Scenario: Consulter indicateurs — alternative ou erreur
    Given le cas alternatif suivant : Conseiller
    When il exécute "GET /dashboard"
    Then Conseiller: aucune donnée globale hors périmètre

  @UC-060 @T-060-03
  Scenario: Consulter indicateurs — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /dashboard"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
