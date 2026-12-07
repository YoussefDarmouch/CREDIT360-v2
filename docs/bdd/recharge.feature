@Recharge
Feature: Recharge — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-045 @T-045-01
  Scenario: Simuler recharge — nominal
    Given Crédit actif accessible, nouveau dossier du même client et allocations explicites par échéance
    And un acteur autorisé (C A R M)
    When il exécute "POST /recharges/simuler"
    Then Solde net calculé depuis les données serveur et allocations explicites, sans règle FIFO implicite

  @UC-045 @T-045-02
  Scenario: Simuler recharge — alternative ou erreur
    Given le cas alternatif suivant : Solde net négatif
    When il exécute "POST /recharges/simuler"
    Then Solde net négatif: 422, aucune demande

  @UC-045 @T-045-03
  Scenario: Simuler recharge — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /recharges/simuler"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-046 @T-046-01
  Scenario: Demander recharge — nominal
    Given Simulation valide et crédit actif
    And un acteur autorisé (C R M)
    When il exécute "POST /recharges"
    Then Demande EN_ATTENTE et nouveau dossier lié

  @UC-046 @T-046-02
  Scenario: Demander recharge — alternative ou erreur
    Given le cas alternatif suivant : Demande ouverte déjà existante
    When il exécute "POST /recharges"
    Then Demande ouverte déjà existante: 409

  @UC-046 @T-046-03
  Scenario: Demander recharge — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /recharges"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-047 @T-047-01
  Scenario: Valider recharge — nominal
    Given Nouveau dossier signé, solde ancien crédit confirmé, habilitation
    And un acteur autorisé (R M)
    When il exécute "POST /recharges/{ref}/valider"
    Then VALIDEE, prête à mise en place dédiée

  @UC-047 @T-047-02
  Scenario: Valider recharge — alternative ou erreur
    Given le cas alternatif suivant : Solde ancien crédit modifié
    When il exécute "POST /recharges/{ref}/valider"
    Then Solde ancien crédit modifié: 409, recalcul requis

  @UC-047 @T-047-03
  Scenario: Valider recharge — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /recharges/{ref}/valider"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-048 @T-048-01
  Scenario: Refuser recharge — nominal
    Given EN_ATTENTE, motif, acteur distinct
    And un acteur autorisé (R M)
    When il exécute "POST /recharges/{ref}/refuser"
    Then REFUSEE

  @UC-048 @T-048-02
  Scenario: Refuser recharge — alternative ou erreur
    Given le cas alternatif suivant : Déjà validée
    When il exécute "POST /recharges/{ref}/refuser"
    Then Déjà validée: 409

  @UC-048 @T-048-03
  Scenario: Refuser recharge — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /recharges/{ref}/refuser"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-049 @T-049-01
  Scenario: Exécuter recharge simulée — nominal
    Given VALIDEE et conditions inchangées, mode démo
    And un acteur autorisé (R M)
    When il exécute "POST /recharges/{ref}/executer"
    Then EXECUTEE, ancien crédit soldé et nouveau créé atomiquement

  @UC-049 @T-049-02
  Scenario: Exécuter recharge simulée — alternative ou erreur
    Given le cas alternatif suivant : Échec simulation
    When il exécute "POST /recharges/{ref}/executer"
    Then Échec simulation: rollback; pas de double financement

  @UC-049 @T-049-03
  Scenario: Exécuter recharge simulée — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /recharges/{ref}/executer"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
