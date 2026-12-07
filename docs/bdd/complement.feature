@Complement
Feature: Complement — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-025 @T-025-01
  Scenario: Demander complément — nominal
    Given EN_COURS ou EN_ATTENTE_DECISION, motif
    And un acteur autorisé (A R M)
    When il exécute "POST /dossiers/{ref}/complements"
    Then COMPLEMENT_REQUIS, analyse invalidée

  @UC-025 @T-025-02
  Scenario: Demander complément — alternative ou erreur
    Given le cas alternatif suivant : Motif absent
    When il exécute "POST /dossiers/{ref}/complements"
    Then Motif absent: 400

  @UC-025 @T-025-03
  Scenario: Demander complément — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/complements"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-026 @T-026-01
  Scenario: Répondre complément — nominal
    Given Complément EN_ATTENTE, dossier accessible
    And un acteur autorisé (C R M)
    When il exécute "POST /dossiers/{ref}/complements/{id}/repondre"
    Then Complément REPONDU, dossier reste COMPLEMENT_REQUIS

  @UC-026 @T-026-02
  Scenario: Répondre complément — alternative ou erreur
    Given le cas alternatif suivant : Complément clôturé
    When il exécute "POST /dossiers/{ref}/complements/{id}/repondre"
    Then Complément clôturé: 409

  @UC-026 @T-026-03
  Scenario: Répondre complément — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/complements/{id}/repondre"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-027 @T-027-01
  Scenario: Clôturer complément — nominal
    Given Complément REPONDU, réponse vérifiée
    And un acteur autorisé (A R M)
    When il exécute "POST /dossiers/{ref}/complements/{id}/cloturer"
    Then CLOTURE; si tous clos retour EN_ANALYSE sans affectation

  @UC-027 @T-027-02
  Scenario: Clôturer complément — alternative ou erreur
    Given le cas alternatif suivant : Complément EN_ATTENTE
    When il exécute "POST /dossiers/{ref}/complements/{id}/cloturer"
    Then Complément EN_ATTENTE: 409

  @UC-027 @T-027-03
  Scenario: Clôturer complément — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/complements/{id}/cloturer"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
