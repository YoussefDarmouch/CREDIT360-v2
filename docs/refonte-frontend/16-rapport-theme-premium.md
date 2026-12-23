# Rapport — thème premium CRÉDIT 360°

## Changements

- Palette marine, bleu et orange conservée; dégradés discrets, ombres et états de survol ajoutés aux tokens partagés.
- Navigation métier commune aux quatre rôles affinée : fond marine profond, sélection accentuée par un repère orange et header plus léger.
- Feuille `premium.css` ajoutée après les styles partagés pour harmoniser les en-têtes, KPI, panneaux, tables, filtres, champs, boutons et statuts malgré l’encapsulation Angular.
- Page de connexion recomposée en présentation éditoriale et formulaire, avec un agencement empilé sur petits écrans.
- UC-010 suit maintenant le patron liste `/simulations`, création en popup, fiche distincte `/simulations/:id` alimentée par l’API de détail existante; la fiche garde l’estimation explicitement indicative.
- Aucun changement au backend, au contrat API, aux workflows métier, aux permissions, aux données ou aux migrations; UC-010 consomme son GET de détail déjà existant.

## Contrôles réalisés

- Capture navigateur de `/login` à 1440 px : [premium-login-1440.png](../../frontend/artifacts/premium-login-1440.png).
- Capture navigateur de l’aperçu isolé des composants partagés à 1440 px : [premium-ui-foundation.png](../../frontend/artifacts/premium-ui-foundation.png). La route d’aperçu n’est disponible qu’en développement et utilise des données explicitement fictives.
- `npm.cmd run build` : réussi. Le budget initial reste dépassé (774,66 kB pour 500 kB); avertissement conservé.
- `npm.cmd test` : 99 tests réussis après l’ajout de la fiche simulation et de sa route.
- UC-010 / RG-02, RG-12, RG-18 : route protégée par UC-010; le backend garde l’autorité sur l’accès au détail et le périmètre propriétaire. Aucun changement de permission, calcul ou donnée.
- Validation visuelle des routes métier et des quatre espaces de rôle : non réalisée dans cette passe. Une capture mobile fiable n’a pas pu être obtenue avec le viewport/DPI du navigateur local.

## Traçabilité

UC/RG/T métier : aucun comportement métier modifié. Migrations : aucune. Risque restant : compléter l’inspection visuelle des routes métier à 320–1440 px et contrôler le budget du bundle dans une tranche dédiée.
