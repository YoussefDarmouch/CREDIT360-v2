@Remboursement
Feature: Remboursement — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-040 @T-040-01
  Scenario: Enregistrer paiement simulé — nominal
    Given Mode démo, crédit actif, montant positif et référence unique
    And un acteur autorisé (R M)
    When il exécute "POST /credits/{ref}/remboursements"
    Then Paiement affecté; soldes recalculés atomiquement

  @UC-040 @T-040-02
  Scenario: Enregistrer paiement simulé — alternative ou erreur
    Given le cas alternatif suivant : Référence réutilisée avec contenu différent
    When il exécute "POST /credits/{ref}/remboursements"
    Then Référence réutilisée avec contenu différent: 409

  @UC-040 @T-040-03
  Scenario: Enregistrer paiement simulé — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /credits/{ref}/remboursements"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
