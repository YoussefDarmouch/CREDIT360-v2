# Roadmap et gates de validation
0. Geler V1 et créer V2 dans un dépôt distinct; valider D-01 à D-14 et le périmètre de démonstration.
1. Initialiser stack, migrations, CI, environnement démo, sécurité et tests auth. Gate : session/révocation/permissions.
2. Référentiels, clients et simulation. Gate : calculs, limites, intégrité.
3. Dossier et pièces. Gate : complétude, uploads, périmètre, transitions.
4. Analyse, compléments et décision. Gate : seuils, affectation, escalade, audit.
5. Contrat et signatures. Gate : identité, version, OTP, trois signatures.
6. Mise en place et échéancier. Gate : idempotence, confirmation et concurrence.
7. Remboursements, impayés et clôture. Gate : exactitude des soldes et alertes.
8. Recharge, mainlevée, assurances. Gate : approbation indépendante, intégrité, refus.
9. Reporting et administration, contrôle de tous les exports. Gate : sécurité et non-régression.
10. E2E complet, documentation, déploiement démo, sauvegarde/restauration.

Chaque tranche commence par finaliser ses DTO/OpenAPI, ses contraintes SQL et ses maquettes; puis tests, backend, frontend, intégration. Aucun passage à la suite sans revue humaine. Les activités non définies précisément (calendrier bancaire, remboursement anticipé, frais, reprise après incident, données agence, intégrations réelles) restent hors périmètre tant que non spécifiées.

## Prompt de démarrage Codex
Lis AGENTS.md et tout docs/. Ne modifie pas V1. Ne génère pas de code applicatif. Vérifie la cohérence entre UC, RG, permissions, workflows, données et tests. Liste les contradictions et les décisions D bloquantes. Propose les ajustements documentaires sans modifier les règles validées. Présente un plan de la première tranche, ses migrations, son contrat API et ses tests attendus. Attends validation humaine avant de commencer la tranche.
