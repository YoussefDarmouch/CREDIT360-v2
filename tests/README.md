# Tests

Les tests unitaires backend vivent dans `backend/src/test`. Les tests Angular vivent avec leurs composants dans `frontend/src`. Les tests E2E Playwright seront ajoutés dans une phase ultérieure.

Tout test d’intégration backend doit charger le profil `test`, vérifier que l’URL cible la base dédiée `credit360_test`, et refuser toute exécution sur `credit360_db`. Aucun test ne crée ni ne supprime une base SQL Server.
