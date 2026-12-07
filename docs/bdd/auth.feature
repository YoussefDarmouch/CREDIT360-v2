@Auth
Feature: Auth — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-001 @T-001-01
  Scenario: Connexion — nominal
    Given Compte actif et identifiants valides
    And un acteur autorisé (Public)
    When il exécute "POST /auth/login"
    Then Session créée et rôle retourné

  @UC-001 @T-001-02
  Scenario: Connexion — alternative ou erreur
    Given le cas alternatif suivant : Identifiants invalides ou compte inactif
    When il exécute "POST /auth/login"
    Then Identifiants invalides ou compte inactif: 401, aucune session

  @UC-002 @T-002-01
  Scenario: Déconnexion — nominal
    Given Session valide
    And un acteur autorisé (C A R M)
    When il exécute "POST /auth/logout"
    Then Session révoquée

  @UC-002 @T-002-02
  Scenario: Déconnexion — alternative ou erreur
    Given le cas alternatif suivant : Session déjà révoquée
    When il exécute "POST /auth/logout"
    Then Session déjà révoquée: 401; aucune nouvelle session

  @UC-002 @T-002-03
  Scenario: Déconnexion — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /auth/logout"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-003 @T-003-01
  Scenario: Demander reset — nominal
    Given Adresse syntaxiquement valide
    And un acteur autorisé (Public)
    When il exécute "POST /auth/forgot-password"
    Then 202 générique; jeton haché si compte actif

  @UC-003 @T-003-02
  Scenario: Demander reset — alternative ou erreur
    Given le cas alternatif suivant : Adresse inconnue
    When il exécute "POST /auth/forgot-password"
    Then Adresse inconnue: même 202, aucun jeton créé

  @UC-004 @T-004-01
  Scenario: Réinitialiser mot de passe — nominal
    Given Jeton valide non consommé et mot de passe conforme
    And un acteur autorisé (Public)
    When il exécute "POST /auth/reset-password"
    Then Mot de passe changé, jeton consommé et sessions révoquées

  @UC-004 @T-004-02
  Scenario: Réinitialiser mot de passe — alternative ou erreur
    Given le cas alternatif suivant : Jeton expiré ou utilisé
    When il exécute "POST /auth/reset-password"
    Then Jeton expiré ou utilisé: 400, aucun changement

  @UC-005 @T-005-01
  Scenario: Consulter profil — nominal
    Given Session valide
    And un acteur autorisé (C A R M)
    When il exécute "GET /auth/me"
    Then Profil personnel sans secret

  @UC-005 @T-005-02
  Scenario: Consulter profil — alternative ou erreur
    Given le cas alternatif suivant : Session invalide
    When il exécute "GET /auth/me"
    Then Session invalide: 401

  @UC-005 @T-005-03
  Scenario: Consulter profil — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /auth/me"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-006 @T-006-01
  Scenario: Changer mot de passe — nominal
    Given Ancien mot de passe valide et nouveau conforme
    And un acteur autorisé (C A R M)
    When il exécute "POST /auth/change-password"
    Then Mot de passe changé, sessions révoquées

  @UC-006 @T-006-02
  Scenario: Changer mot de passe — alternative ou erreur
    Given le cas alternatif suivant : Ancien mot de passe incorrect
    When il exécute "POST /auth/change-password"
    Then Ancien mot de passe incorrect: 400

  @UC-006 @T-006-03
  Scenario: Changer mot de passe — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /auth/change-password"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
