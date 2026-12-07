@Rapport
Feature: Rapport — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-061 @T-061-01
  Scenario: Exporter rapport — nominal
    Given Filtres valides et permission export
    And un acteur autorisé (C A R M)
    When il exécute "GET /rapports/export"
    Then Fichier filtré et audit export

  @UC-061 @T-061-02
  Scenario: Exporter rapport — alternative ou erreur
    Given le cas alternatif suivant : Filtre agence/périmètre non autorisé
    When il exécute "GET /rapports/export"
    Then Filtre agence/périmètre non autorisé: 403

  @UC-061 @T-061-03
  Scenario: Exporter rapport — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /rapports/export"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
