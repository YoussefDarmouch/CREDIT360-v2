@Assurance
Feature: Assurance — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-054 @T-054-01
  Scenario: Proposer assurance — nominal
    Given Crédit actif accessible et taux annuel administré en pourcentage
    And le taux correspond à la configuration active du catalogue
    And un acteur autorisé (C R M)
    When il exécute "POST /assurances"
    Then PROPOSEE avec prime mensuelle égale à capital multiplié par taux annuel puis divisé par 1200
    And le taux utilisé et la prime sont figés sur l'assurance

  @UC-054 @T-054-02
  Scenario: Proposer assurance — alternative ou erreur
    Given le cas alternatif suivant : Taux prime absent
    When il exécute "POST /assurances"
    Then Taux prime absent: 409

  @UC-054 @T-054-03
  Scenario: Proposer assurance — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /assurances"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-055 @T-055-01
  Scenario: Souscrire assurance — nominal
    Given PROPOSEE et consentement signé importé via "POST /assurances/{ref}/consentement"
    And le fichier est de type CONSENTEMENT_ASSURANCE, disponible et rattaché à cette proposition
    And un acteur autorisé (C R M)
    When il exécute "POST /assurances/{ref}/souscrire"
    Then SOUSCRITE avec capital assuré, taux et prime snapshot inchangés
    And l'import du consentement et la souscription sont audités

  @UC-055 @T-055-04
  Scenario: Refuser une pièce du dossier comme consentement d'assurance
    Given PROPOSEE et une pièce de dossier active qui n'est pas liée comme consentement à la proposition
    When il tente "POST /assurances/{ref}/souscrire" avec l'identifiant de cette pièce
    Then la souscription est refusée avec 409
    And l'assurance reste PROPOSEE sans mutation métier

  @UC-055 @T-055-05
  Scenario: Refuser une deuxième souscription
    Given une assurance SOUSCRITE avec un consentement disponible
    When un acteur autorisé répète "POST /assurances/{ref}/souscrire"
    Then la transition est refusée avec 409
    And une seule souscription est conservée

  @UC-055 @T-055-02
  Scenario: Souscrire assurance — alternative ou erreur
    Given le cas alternatif suivant : Consentement manquant
    When il exécute "POST /assurances/{ref}/souscrire"
    Then Consentement manquant: 409

  @UC-055 @T-055-03
  Scenario: Souscrire assurance — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /assurances/{ref}/souscrire"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-056 @T-056-01
  Scenario: Activer assurance — nominal
    Given SOUSCRITE, crédit mis en place
    And un acteur autorisé (R M)
    When il exécute "POST /assurances/{ref}/activer"
    Then ACTIVE, date effet enregistrée

  @UC-056 @T-056-02
  Scenario: Activer assurance — alternative ou erreur
    Given le cas alternatif suivant : Crédit absent
    When il exécute "POST /assurances/{ref}/activer"
    Then Crédit absent: 409

  @UC-056 @T-056-03
  Scenario: Activer assurance — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /assurances/{ref}/activer"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-057 @T-057-01
  Scenario: Résilier assurance — nominal
    Given ACTIVE et motif
    And un acteur autorisé (R M)
    When il exécute "POST /assurances/{ref}/resilier"
    Then RESILIEE

  @UC-057 @T-057-02
  Scenario: Résilier assurance — alternative ou erreur
    Given le cas alternatif suivant : PROPOSEE
    When il exécute "POST /assurances/{ref}/resilier"
    Then PROPOSEE: 409

  @UC-057 @T-057-03
  Scenario: Résilier assurance — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /assurances/{ref}/resilier"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
