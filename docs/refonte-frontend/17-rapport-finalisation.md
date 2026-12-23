# Rapport UI-17 — finalisation de la refonte frontend

Date : 15 décembre 2026. Cette tranche reprend les modifications existantes et ne repart pas de zéro.

## Réalisations

- Fiche de simulation `/simulations/:id` séparée de la liste; la création reste une opération distincte.
- Formulaires des garanties, observations d'analyse, demande de complément, décision d'acceptation/refus et opérations post-octroi ouverts dans le composant modal partagé. Les opérations sans saisie restent des actions directes.
- Lazy loading des vues Angular et configuration de routes de production sans route de démonstration. Le budget Angular de 500 kB reste inchangé.
- Harmonisation responsive partagée et locale; ajout d'une règle mobile pour empêcher le débordement horizontal de la connexion.
- Aucun changement de règles métier, permission, API backend, migration ou base de données.

## Contrôles exécutés

- `npm.cmd test` — 99 tests réussis dans Chrome Headless 158.
- `npm.cmd run build` — build de production réussi; initial : **348,69 kB**. Le rapport UI-16 indiquait **774,66 kB**, soit une baisse de **425,97 kB (55,0 %)**. Aucun budget n'a été augmenté.
- Inspection navigateur : `/login` à 1440 px et 390 px; document mobile sans débordement horizontal. Aperçu isolé des composants partagé capturé à 1440 px.
- La sortie de production ne contient pas de chunk de démonstration UI.
- `git diff --check HEAD` a été exécuté après correction de la ligne vide finale dans `post-disbursement-page.component.ts`; aucune erreur de whitespace ne reste. Git signale des conversions de fin de ligne LF/CRLF sur les fichiers frontend modifiés.

## Pages et validation restante

- Le layout commun, la connexion et l'aperçu des composants ont été inspectés visuellement.
- Les écrans authentifiés des rôles CONSEILLER, ANALYSTE, RESPONSABLE et ADMINISTRATEUR n'ont pas été inspectés dans le navigateur : aucun compte de test utilisable n'était fourni. Les tests Angular de routage/rendu n'attestent pas leur validation visuelle réelle.
- La validation utilisateur doit parcourir les listes, filtres, permissions, modals, détails, documents, historiques et workflows des quatre rôles. Aucun workflow métier réel ni test backend/SQL n'a été exécuté dans cette passe.

Verdict : **NO-GO pour la validation utilisateur finale** tant que l'inspection des quatre espaces authentifiés n'est pas effectuée avec des comptes de test autorisés. La suite Angular et le build de production sont verts.
