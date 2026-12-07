@Decision
Feature: Decision — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-028 @T-028-01
  Scenario: Vérifier habilitation — nominal
    Given Dossier accessible
    And un acteur autorisé (C A R M)
    When il exécute "GET /dossiers/{ref}/habilitations"
    Then Autorise, rôle requis et motif retournés

  @UC-028 @T-028-02
  Scenario: Vérifier habilitation — alternative ou erreur
    Given le cas alternatif suivant : Montant au-dessus du plafond
    When il exécute "GET /dossiers/{ref}/habilitations"
    Then Montant au-dessus du plafond: autorise=false

  @UC-028 @T-028-03
  Scenario: Vérifier habilitation — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /dossiers/{ref}/habilitations"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-029 @T-029-01
  Scenario: Valider crédit — nominal
    Given EN_ATTENTE_DECISION, analyse éligible, seuil et séparation respectés
    And un acteur autorisé (A R M)
    When il exécute "POST /dossiers/{ref}/decisions/valider"
    Then ACCEPTE, décision et conditions figées

  @UC-029 @T-029-02
  Scenario: Valider crédit — alternative ou erreur
    Given le cas alternatif suivant : Plafond dépassé
    When il exécute "POST /dossiers/{ref}/decisions/valider"
    Then Plafond dépassé: 403; analyse périmée: 409

  @UC-029 @T-029-03
  Scenario: Valider crédit — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/decisions/valider"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-030 @T-030-01
  Scenario: Refuser crédit — nominal
    Given EN_ATTENTE_DECISION, motif et habilitation
    And un acteur autorisé (A R M)
    When il exécute "POST /dossiers/{ref}/decisions/refuser"
    Then REFUSE, décision historisée

  @UC-030 @T-030-02
  Scenario: Refuser crédit — alternative ou erreur
    Given le cas alternatif suivant : Motif absent
    When il exécute "POST /dossiers/{ref}/decisions/refuser"
    Then Motif absent: 400

  @UC-030 @T-030-03
  Scenario: Refuser crédit — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/decisions/refuser"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-031 @T-031-01
  Scenario: Ajourner crédit — nominal
    Given EN_ATTENTE_DECISION, motif et habilitation
    And un acteur autorisé (A R M)
    When il exécute "POST /dossiers/{ref}/decisions/ajourner"
    Then AJOURNE

  @UC-031 @T-031-02
  Scenario: Ajourner crédit — alternative ou erreur
    Given le cas alternatif suivant : Motif absent
    When il exécute "POST /dossiers/{ref}/decisions/ajourner"
    Then Motif absent: 400

  @UC-031 @T-031-03
  Scenario: Ajourner crédit — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/decisions/ajourner"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-032 @T-032-01
  Scenario: Reprendre ajournement — nominal
    Given AJOURNE et permission
    And un acteur autorisé (A R M)
    When il exécute "POST /dossiers/{ref}/reprendre"
    Then EN_ANALYSE, nouvelle instruction requise

  @UC-032 @T-032-02
  Scenario: Reprendre ajournement — alternative ou erreur
    Given le cas alternatif suivant : REFUSE
    When il exécute "POST /dossiers/{ref}/reprendre"
    Then REFUSE: 409

  @UC-032 @T-032-03
  Scenario: Reprendre ajournement — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/reprendre"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-033 @T-033-01
  Scenario: Escalader décision — nominal
    Given EN_ATTENTE_DECISION et plafond insuffisant
    And un acteur autorisé (A R M)
    When il exécute "POST /dossiers/{ref}/escalader"
    Then Reste EN_ATTENTE_DECISION, rôle cible notifié

  @UC-033 @T-033-02
  Scenario: Escalader décision — alternative ou erreur
    Given le cas alternatif suivant : Aucun rôle supérieur habilité
    When il exécute "POST /dossiers/{ref}/escalader"
    Then Aucun rôle supérieur habilité: 409

  @UC-033 @T-033-03
  Scenario: Escalader décision — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/escalader"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
