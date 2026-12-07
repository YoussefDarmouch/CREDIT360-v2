@Mainlevee
Feature: Mainlevee — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-050 @T-050-01
  Scenario: Demander mainlevée — nominal
    Given Crédit SOLDE, garantie active
    And un acteur autorisé (C R M)
    When il exécute "POST /mainlevees"
    Then EN_ATTENTE

  @UC-050 @T-050-02
  Scenario: Demander mainlevée — alternative ou erreur
    Given le cas alternatif suivant : Crédit actif
    When il exécute "POST /mainlevees"
    Then Crédit actif: 409

  @UC-050 @T-050-03
  Scenario: Demander mainlevée — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /mainlevees"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-051 @T-051-01
  Scenario: Valider mainlevée — nominal
    Given EN_ATTENTE et acteur distinct du demandeur
    And un acteur autorisé (R M)
    When il exécute "POST /mainlevees/{ref}/valider"
    Then VALIDEE

  @UC-051 @T-051-02
  Scenario: Valider mainlevée — alternative ou erreur
    Given le cas alternatif suivant : Demande propre
    When il exécute "POST /mainlevees/{ref}/valider"
    Then Demande propre: 403

  @UC-051 @T-051-03
  Scenario: Valider mainlevée — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /mainlevees/{ref}/valider"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-052 @T-052-01
  Scenario: Refuser mainlevée — nominal
    Given EN_ATTENTE, motif et acteur distinct
    And un acteur autorisé (R M)
    When il exécute "POST /mainlevees/{ref}/refuser"
    Then REFUSEE

  @UC-052 @T-052-02
  Scenario: Refuser mainlevée — alternative ou erreur
    Given le cas alternatif suivant : Motif absent
    When il exécute "POST /mainlevees/{ref}/refuser"
    Then Motif absent: 400

  @UC-052 @T-052-03
  Scenario: Refuser mainlevée — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /mainlevees/{ref}/refuser"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-053 @T-053-01
  Scenario: Délivrer mainlevée — nominal
    Given VALIDEE et certificat disponible ou générable
    And un acteur autorisé (R M)
    When il exécute "POST /mainlevees/{ref}/delivrer"
    Then DELIVREE et garantie LIBEREE

  @UC-053 @T-053-02
  Scenario: Délivrer mainlevée — alternative ou erreur
    Given le cas alternatif suivant : Génération PDF échoue
    When il exécute "POST /mainlevees/{ref}/delivrer"
    Then Génération PDF échoue: pas de DELIVREE

  @UC-053 @T-053-03
  Scenario: Délivrer mainlevée — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /mainlevees/{ref}/delivrer"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
