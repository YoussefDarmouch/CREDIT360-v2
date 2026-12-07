@Dossier
Feature: Dossier — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-011 @T-011-01
  Scenario: Créer brouillon — nominal
    Given Client accessible et produit actif
    And un acteur autorisé (C R M)
    When il exécute "POST /dossiers"
    Then Dossier A_COMPLETER avec checklist figée

  @UC-011 @T-011-02
  Scenario: Créer brouillon — alternative ou erreur
    Given le cas alternatif suivant : Produit inactif
    When il exécute "POST /dossiers"
    Then Produit inactif: 409

  @UC-011 @T-011-03
  Scenario: Créer brouillon — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-012 @T-012-01
  Scenario: Lister dossiers — nominal
    Given Utilisateur authentifié
    And un acteur autorisé (C A R M)
    When il exécute "GET /dossiers"
    Then Liste filtrée par périmètre

  @UC-012 @T-012-02
  Scenario: Lister dossiers — alternative ou erreur
    Given le cas alternatif suivant : Conseiller ne voit aucun dossier tiers
    When il exécute "GET /dossiers"
    Then Conseiller ne voit aucun dossier tiers

  @UC-012 @T-012-03
  Scenario: Lister dossiers — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /dossiers"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-013 @T-013-01
  Scenario: Consulter dossier — nominal
    Given Dossier accessible
    And un acteur autorisé (C A R M)
    When il exécute "GET /dossiers/{ref}"
    Then Détail et actions autorisées

  @UC-013 @T-013-02
  Scenario: Consulter dossier — alternative ou erreur
    Given le cas alternatif suivant : Dossier tiers conseiller
    When il exécute "GET /dossiers/{ref}"
    Then Dossier tiers conseiller: 403

  @UC-013 @T-013-03
  Scenario: Consulter dossier — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /dossiers/{ref}"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-014 @T-014-01
  Scenario: Modifier brouillon — nominal
    Given A_COMPLETER et version valide
    And un acteur autorisé (C R M)
    When il exécute "PATCH /dossiers/{ref}"
    Then Données mises à jour, simulation précédente invalidée si nécessaire

  @UC-014 @T-014-02
  Scenario: Modifier brouillon — alternative ou erreur
    Given le cas alternatif suivant : EN_ANALYSE
    When il exécute "PATCH /dossiers/{ref}"
    Then EN_ANALYSE: 409

  @UC-014 @T-014-03
  Scenario: Modifier brouillon — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "PATCH /dossiers/{ref}"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-018 @T-018-01
  Scenario: Soumettre dossier — nominal
    Given A_COMPLETER, toutes pièces obligatoires valides
    And un acteur autorisé (C R M)
    When il exécute "POST /dossiers/{ref}/soumettre"
    Then EN_ANALYSE et notification file analyse

  @UC-018 @T-018-02
  Scenario: Soumettre dossier — alternative ou erreur
    Given le cas alternatif suivant : Pièce manquante
    When il exécute "POST /dossiers/{ref}/soumettre"
    Then Pièce manquante: 409, reste A_COMPLETER

  @UC-018 @T-018-03
  Scenario: Soumettre dossier — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/soumettre"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-019 @T-019-01
  Scenario: Annuler brouillon — nominal
    Given A_COMPLETER et motif renseigné
    And un acteur autorisé (C R M)
    When il exécute "POST /dossiers/{ref}/annuler"
    Then ANNULE

  @UC-019 @T-019-02
  Scenario: Annuler brouillon — alternative ou erreur
    Given le cas alternatif suivant : EN_ANALYSE
    When il exécute "POST /dossiers/{ref}/annuler"
    Then EN_ANALYSE: 409

  @UC-019 @T-019-03
  Scenario: Annuler brouillon — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/annuler"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
