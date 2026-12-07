@Client
Feature: Client — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-007 @T-007-01
  Scenario: Créer client — nominal
    Given Identité valide et CIN non existante
    And un acteur autorisé (C R M)
    When il exécute "POST /clients"
    Then Client créé

  @UC-007 @T-007-02
  Scenario: Créer client — alternative ou erreur
    Given le cas alternatif suivant : CIN déjà utilisée
    When il exécute "POST /clients"
    Then CIN déjà utilisée: 409; aucun doublon

  @UC-007 @T-007-03
  Scenario: Créer client — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /clients"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-008 @T-008-01
  Scenario: Rechercher client — nominal
    Given Recherche autorisée dans le périmètre
    And un acteur autorisé (C A R M)
    When il exécute "GET /clients"
    Then Résultats filtrés et paginés

  @UC-008 @T-008-02
  Scenario: Rechercher client — alternative ou erreur
    Given le cas alternatif suivant : Client hors périmètre
    When il exécute "GET /clients"
    Then Client hors périmètre: absent des résultats

  @UC-008 @T-008-03
  Scenario: Rechercher client — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /clients"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-009 @T-009-01
  Scenario: Modifier client — nominal
    Given Client accessible et version correcte
    And un acteur autorisé (C R M)
    When il exécute "PATCH /clients/{id}"
    Then Coordonnées mises à jour sans altérer snapshots

  @UC-009 @T-009-02
  Scenario: Modifier client — alternative ou erreur
    Given le cas alternatif suivant : Version obsolète
    When il exécute "PATCH /clients/{id}"
    Then Version obsolète: 409

  @UC-009 @T-009-03
  Scenario: Modifier client — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "PATCH /clients/{id}"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-007 @T-007-CIN-CASE
  Scenario: La comparaison de CIN ignore les espaces extérieurs et la casse
    Given un client dont la CIN normalisée existe déjà
    When un conseiller crée un client avec cette CIN en casse différente et entourée d'espaces
    Then l'API répond 409 sans exposer les données du client existant
    And aucun second client n'est persisté

  @UC-008 @T-008-SCOPE
  Scenario: Un conseiller consulte uniquement les clients de son périmètre
    Given un client créé par un autre conseiller sans demande créée par l'acteur courant
    When le conseiller recherche ou consulte ce client
    Then le client est absent des résultats et la fiche répond 404

  @UC-009 @T-009-IDENTITY
  Scenario: La modification des coordonnées ne change pas l'identité du client
    Given une fiche accessible et sa version ROWVERSION courante
    When le conseiller met à jour ses coordonnées avec If-Match
    Then seules téléphone, email, adresse et profession changent
    And une version périmée répond 409 sans mutation
