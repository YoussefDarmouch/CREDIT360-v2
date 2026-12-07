@Notification
Feature: Notification — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-058 @T-058-01
  Scenario: Lister notifications — nominal
    Given Session valide
    And un acteur autorisé (C A R M)
    When il exécute "GET /notifications"
    Then Notifications du destinataire uniquement

  @UC-058 @T-058-02
  Scenario: Lister notifications — alternative ou erreur
    Given le cas alternatif suivant : Notification tierce exclue
    When il exécute "GET /notifications"
    Then Notification tierce exclue

  @UC-058 @T-058-03
  Scenario: Lister notifications — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /notifications"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-059 @T-059-01
  Scenario: Marquer notification lue — nominal
    Given Destinataire authentifié
    And un acteur autorisé (C A R M)
    When il exécute "PATCH /notifications/{id}/lue"
    Then lue=true, opération idempotente

  @UC-059 @T-059-02
  Scenario: Marquer notification lue — alternative ou erreur
    Given le cas alternatif suivant : Notification tierce
    When il exécute "PATCH /notifications/{id}/lue"
    Then Notification tierce: 403

  @UC-059 @T-059-03
  Scenario: Marquer notification lue — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "PATCH /notifications/{id}/lue"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
