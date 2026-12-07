@Admin
Feature: Admin — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-062 @T-062-01
  Scenario: Créer utilisateur — nominal
    Given Admin habilité et email unique
    And un acteur autorisé (M)
    When il exécute "POST /admin/utilisateurs"
    Then Compte créé avec invitation sécurisée

  @UC-062 @T-062-02
  Scenario: Créer utilisateur — alternative ou erreur
    Given le cas alternatif suivant : Email existant
    When il exécute "POST /admin/utilisateurs"
    Then Email existant: 409

  @UC-062 @T-062-03
  Scenario: Créer utilisateur — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /admin/utilisateurs"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-063 @T-063-01
  Scenario: Modifier utilisateur — nominal
    Given Admin habilité, version correcte
    And un acteur autorisé (M)
    When il exécute "PATCH /admin/utilisateurs/{id}"
    Then Compte actualisé; sessions révoquées si rôle/activation change

  @UC-063 @T-063-02
  Scenario: Modifier utilisateur — alternative ou erreur
    Given le cas alternatif suivant : Désactivation dernier admin actif
    When il exécute "PATCH /admin/utilisateurs/{id}"
    Then Désactivation dernier admin actif: 409

  @UC-063 @T-063-03
  Scenario: Modifier utilisateur — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "PATCH /admin/utilisateurs/{id}"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-064 @T-064-01
  Scenario: Modifier permissions — nominal
    Given Permission administrative, règles de garde respectées
    And un acteur autorisé (M)
    When il exécute "PUT /admin/roles/{role}/permissions"
    Then Matrice mise à jour et sessions impactées révoquées

  @UC-064 @T-064-02
  Scenario: Modifier permissions — alternative ou erreur
    Given le cas alternatif suivant : Auto-élévation ou suppression garde-fou
    When il exécute "PUT /admin/roles/{role}/permissions"
    Then Auto-élévation ou suppression garde-fou: 403

  @UC-064 @T-064-03
  Scenario: Modifier permissions — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "PUT /admin/roles/{role}/permissions"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-065 @T-065-01
  Scenario: Gérer produit crédit — nominal
    Given Bornes et taux cohérents
    And un acteur autorisé (M)
    When il exécute "PUT /admin/types-credits/{id}"
    Then Nouvelle version de produit

  @UC-065 @T-065-02
  Scenario: Gérer produit crédit — alternative ou erreur
    Given le cas alternatif suivant : Minimum > maximum
    When il exécute "PUT /admin/types-credits/{id}"
    Then Minimum > maximum: 400

  @UC-065 @T-065-03
  Scenario: Gérer produit crédit — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "PUT /admin/types-credits/{id}"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-066 @T-066-01
  Scenario: Gérer pièces requises — nominal
    Given Produit existant, exigences valides
    And un acteur autorisé (M)
    When il exécute "PUT /admin/types-credits/{id}/pieces-requises"
    Then Référentiel versionné

  @UC-066 @T-066-02
  Scenario: Gérer pièces requises — alternative ou erreur
    Given le cas alternatif suivant : Modification rétroactive checklist
    When il exécute "PUT /admin/types-credits/{id}/pieces-requises"
    Then Modification rétroactive checklist: interdite

  @UC-066 @T-066-03
  Scenario: Gérer pièces requises — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "PUT /admin/types-credits/{id}/pieces-requises"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-067 @T-067-01
  Scenario: Modifier seuil — nominal
    Given Admin habilité, valeurs cohérentes et justification
    And un acteur autorisé (M)
    When il exécute "PUT /admin/habilitations/{role}"
    Then Seuil versionné et audité

  @UC-067 @T-067-02
  Scenario: Modifier seuil — alternative ou erreur
    Given le cas alternatif suivant : Seuil négatif
    When il exécute "PUT /admin/habilitations/{role}"
    Then Seuil négatif: 400

  @UC-067 @T-067-03
  Scenario: Modifier seuil — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "PUT /admin/habilitations/{role}"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-068 @T-068-01
  Scenario: Modifier paramètre — nominal
    Given Clé autorisée, valeur typée
    And un acteur autorisé (M)
    When il exécute "PUT /admin/parametres/{cle}"
    Then Paramètre versionné et audité

  @UC-068 @T-068-02
  Scenario: Modifier paramètre — alternative ou erreur
    Given le cas alternatif suivant : Clé secret ou valeur invalide
    When il exécute "PUT /admin/parametres/{cle}"
    Then Clé secret ou valeur invalide: 400

  @UC-068 @T-068-03
  Scenario: Modifier paramètre — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "PUT /admin/parametres/{cle}"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-069 @T-069-01
  Scenario: Consulter audit — nominal
    Given Admin habilité
    And un acteur autorisé (M)
    When il exécute "GET /admin/audit"
    Then Journal filtré et paginé sans secrets

  @UC-069 @T-069-02
  Scenario: Consulter audit — alternative ou erreur
    Given le cas alternatif suivant : Non-admin
    When il exécute "GET /admin/audit"
    Then Non-admin: 403

  @UC-069 @T-069-03
  Scenario: Consulter audit — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /admin/audit"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-062 @T-062-04
  Scenario: Créer un compte avec restrictions RBAC transactionnelles
    Given un rôle actif et un ensemble de permissions héritées
    And les restrictions demandées sont dans les permissions héritées non protégées
    When l'administrateur crée le compte avec ces restrictions
    Then Person, User, restrictions DENY et audit de succès sont validés ensemble
    And les permissions effectives sont celles du rôle moins les restrictions

  @UC-062 @T-062-05
  Scenario: Échec après flush pendant la création avec restrictions
    Given Person, User et restrictions ont été flushés dans la transaction de création
    When une erreur runtime survient avant le succès
    Then Person, User, restrictions et audit de succès sont tous annulés
    And aucun compte partiel ne subsiste