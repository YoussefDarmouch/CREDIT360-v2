@Signature
Feature: Signature — CRÉDIT 360 V2
  # Spécifications en langage métier, définitions de steps à implémenter.

  @UC-035 @T-035-01
  Scenario: Envoyer OTP — nominal
    Given ACCEPTE, contrat courant, acteur habilité pour signataire
    And un acteur autorisé (C R M)
    When il exécute "POST /dossiers/{ref}/signatures/{signataire}/otp"
    Then Challenge créé, 202 sans code dans réponse

  @UC-035 @T-035-02
  Scenario: Envoyer OTP — alternative ou erreur
    Given le cas alternatif suivant : Renvoi trop rapide
    When il exécute "POST /dossiers/{ref}/signatures/{signataire}/otp"
    Then Renvoi trop rapide: 429

  @UC-035 @T-035-03
  Scenario: Envoyer OTP — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/signatures/{signataire}/otp"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée

  @UC-036 @T-036-01
  Scenario: Confirmer signature — nominal
    Given Challenge valide lié au signataire et au contrat, identité vérifiée
    And un acteur autorisé (C R M Client)
    When il exécute "POST /dossiers/{ref}/signatures/{signataire}/confirmer"
    Then Signature unique; SIGNE si trois signatures valides

  @UC-036 @T-036-02
  Scenario: Confirmer signature — alternative ou erreur
    Given le cas alternatif suivant : OTP erroné
    When il exécute "POST /dossiers/{ref}/signatures/{signataire}/confirmer"
    Then OTP erroné: 400 et compteur incrémenté; expiré: 400

  @UC-036 @T-036-03
  Scenario: Confirmer signature — accès interdit
    Given un acteur sans autorisation ou hors périmètre
    When il tente "POST /dossiers/{ref}/signatures/{signataire}/confirmer"
    Then l’accès est refusé selon le contrat
    And aucune donnée métier non autorisée n’est lue ou modifiée
