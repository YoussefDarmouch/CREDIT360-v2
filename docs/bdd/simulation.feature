@Simulation
Feature: Simulation — CRÉDIT 360 V2
  # Scénarios UC-010; produits réels du catalogue et utilisateurs SQL dédiés aux tests.

  @UC-010 @T-010-01
  Scenario: Simuler crédit — nominal
    Given un produit actif et des bornes satisfaites
    And un revenu positif et des charges existantes non négatives
    And un acteur autorisé (C A R M)
    When il exécute "POST /simulations"
    Then le serveur recalcule les montants et persiste résultats et snapshots
    And aucun dossier de crédit n'est créé

  @UC-010 @T-010-02
  Scenario: Simuler crédit — alternative ou erreur
    Given le cas alternatif suivant : Revenu nul ou capital/durée hors bornes
    When il exécute "POST /simulations"
    Then le refus est 400 sans simulation enregistrée
    And un ratio supérieur au seuil inclusif produit une simulation non éligible

  @UC-010 @T-010-04
  Scenario: Associer un client autorisé
    Given un utilisateur ayant UC-010 et UC-008 et un client visible dans son périmètre
    When il associe ce client à une simulation valide
    Then la simulation conserve le lien facultatif au client

  @UC-010 @T-010-05
  Scenario: Client hors périmètre
    Given un utilisateur ayant UC-010 mais pas accès au client sélectionné
    When il demande une simulation associée à ce client
    Then l'accès est refusé et aucune simulation n'est écrite

  @UC-010 @T-010-06
  Scenario: Historique privé à son créateur
    Given une simulation créée par un autre utilisateur
    When l'utilisateur consulte son historique ou demande le détail de cette simulation
    Then la simulation n'est pas visible

  @UC-010 @T-010-07
  Scenario: Permission UC-010 absente
    Given un utilisateur authentifié sans permission effective UC-010
    When il envoie une simulation valide
    Then la réponse est 403 et aucune simulation n'est créée

  @UC-010 @T-010-08
  Scenario: L'évolution du catalogue préserve une simulation
    Given une simulation enregistrée avec le produit actif
    When l'administrateur modifie le libellé et le taux du catalogue
    Then l'historique conserve le libellé et le taux appliqués à la simulation

  @UC-010 @T-010-03
  Scenario: Simuler crédit — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /simulations"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
