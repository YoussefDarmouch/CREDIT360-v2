@Piece
Feature: Piece — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-015 @T-015-01
  Scenario: Déposer pièce — nominal
    Given A_COMPLETER ou COMPLEMENT_REQUIS, exigence applicable
    And un acteur autorisé (C R M)
    When il exécute "POST /dossiers/{ref}/pieces"
    Then Pièce privée déposée et checklist recalculée

  @UC-015 @T-015-02
  Scenario: Déposer pièce — alternative ou erreur
    Given le cas alternatif suivant : Fichier >5 Mio
    When il exécute "POST /dossiers/{ref}/pieces"
    Then Fichier >5 Mio: 413; signature fichier invalide: 400

  @UC-015 @T-015-03
  Scenario: Déposer pièce — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/pieces"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-016 @T-016-01
  Scenario: Retirer pièce — nominal
    Given Pièce appartenant au dossier modifiable
    And un acteur autorisé (C R M)
    When il exécute "DELETE /dossiers/{ref}/pieces/{id}"
    Then Pièce marquée retirée

  @UC-016 @T-016-02
  Scenario: Retirer pièce — alternative ou erreur
    Given le cas alternatif suivant : Pièce d’un autre dossier
    When il exécute "DELETE /dossiers/{ref}/pieces/{id}"
    Then Pièce d’un autre dossier: 404; dossier accepté: 409

  @UC-016 @T-016-03
  Scenario: Retirer pièce — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "DELETE /dossiers/{ref}/pieces/{id}"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-017 @T-017-01
  Scenario: Télécharger pièce — nominal
    Given Accès dossier et pièce associée
    And un acteur autorisé (C A R M)
    When il exécute "GET /dossiers/{ref}/pieces/{id}/contenu"
    Then Flux privé sans chemin disque exposé

  @UC-017 @T-017-02
  Scenario: Télécharger pièce — alternative ou erreur
    Given le cas alternatif suivant : Pièce tierce
    When il exécute "GET /dossiers/{ref}/pieces/{id}/contenu"
    Then Pièce tierce: 404

  @UC-017 @T-017-03
  Scenario: Télécharger pièce — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "GET /dossiers/{ref}/pieces/{id}/contenu"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
