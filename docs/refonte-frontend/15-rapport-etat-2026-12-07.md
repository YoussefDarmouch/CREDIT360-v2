# Suivi d'implementation frontend — 7 decembre 2026

## Verdict

**En cours, non valide pour livraison.** Le rapport distingue la compilation et les tests des controles visuels. Aucune page n'est marquee « validee visuellement » sans inspection navigateur.

## Corrections implementees

- Tokens de couleur, typographie, rayons, espacements et ombres partages dans `frontend/src/styles/tokens.css`; imports communs dans `frontend/src/styles.css`.
- Conventions globales pour layout, boutons, controles, tableaux, cartes, badges, alertes, toasts, modals et responsive dans `frontend/src/styles/`.
- Layout partage par roles. Le contenu du workspace utilise maintenant la largeur disponible apres la sidebar, un padding horizontal de 16 a 24 px et un en-tete compact.
- Checkbox et radio exclues des styles de champs textuels et fixees a 16 px dans les scopes communs.
- `FilterBar` applique aux listes clients, dossiers et files d'instruction; les recherches et statuts continuent d'utiliser les API et valeurs disponibles.
- Onglets de detail fonctionnels pour les sections dossier et instruction; la section active controle le contenu affiche et les sections sensibles restent conditionnees aux permissions existantes.
- `ModalForm` utilise pour plusieurs operations de client, simulation, administration, catalogue, assurance, brouillon et complement. `ConfirmDialog` remplace deux confirmations natives.
- Toast partage utilise sur plusieurs mutations existantes. Aucun changement backend, base, migration ou regle de permission n'est inclus dans cette refonte.

## Etat par route

| Route | Vue / roles selon les guards | Harmonisation ou test code | Validation visuelle | Reste notable |
|---|---|---|---|---|
| `/`, `/login`, `/forgot-password`, `/reset-password` | Redirection / public | Auth et routes couvertes par specs existantes | Non | Verifier les vues et tailles mobile/tablette |
| `/change-password`, `/profil` | Authentifie; UC-006 pour changement | Style global partage | Non | Harmoniser leurs en-tetes et verifier clavier |
| `/signature/client` | Challenge public | Toast de succes partage | Non | Parcours OTP reel non rejoue |
| `/clients`, `/clients/:id` | UC-008; mutations selon UC-007/009 | Creation/modification en popup; FilterBar; tests client | Non | Verifier pagination, erreurs et detail visuellement |
| `/simulations` | UC-010 | Formulaire en popup; tests de creation | Non | Verifier etats de validation et historique |
| `/dossiers/nouveau` | Conseiller, UC-011 | Formulaire autonome de creation | Non | Revue responsive et parcours complet |
| `/dossiers` | Quatre roles par guard/UC-012 | FilterBar, tableau et pagination; spec de route | Non | Operations documentaires et etats en navigateur |
| `/dossiers/:reference` | Quatre roles par guard/UC-013 | Onglets actifs, edition en popup, complement en popup, confirmation de retrait; specs de route | Non | Historique et documents; clics clavier |
| `/dossiers/:reference/garanties` | Quatre roles par guard/UC-077 | Proposition en popup; toast partage | Non | Edition, evaluation, rattachement et constitution restent inline |
| `/analyses/a-traiter`, `/analyses/mes-dossiers` | Analyste, responsable, administrateur selon guards | FilterBar; meme workspace et style | Non | Saisie d'analyse/complement a separer en modals |
| `/analyses/decisions`, `/analyses/dossier/:reference` | UC-028/023 et roles selon guards | Onglets de detail actifs; tests de route | Non | Champs de decision et refus restent inline |
| `/home/conseiller` | Conseiller, UC-060 | Cartes/table partagent le theme global | Non | Dashboard non inspecte en navigateur |
| `/home/analyste`, `/home/responsable` | Role et UC-060 | Workspace partage | Non | Dashboard non inspecte en navigateur |
| `/home/administrateur`, `/admin/dashboard` | Administrateur, UC-060 | Vue role/admin et composants communs | Non | Dashboard non inspecte en navigateur |
| `/credits` | UC-038 | Remboursement en `ModalForm`, cloture protegee par `ConfirmDialog`, toast partage | Non | Verifier les fenetres et le calendrier en navigateur |
| `/impayes` | UC-043, roles declares par route | Mise en page globale | Non | Action de recouvrement et motif restent inline |
| `/recharges` | UC-045/046 | Donnees API, allocations explicites conservees | Non | Assistant de recharge et decisions restent inline |
| `/mainlevees` | UC-050 | Donnees API et suivi existants | Non | Demande, decision, radiation restent inline |
| `/assurances` | UC-071 | Donnees API, upload de consentement, feedback partage | Non | Proposition et resiliation restent inline |
| `/admin/utilisateurs` | Administrateur, UC-062 | CRUD et reset en modals | Non | Revue responsive/navigation visuelle |
| `/admin/roles` | Administrateur, UC-064 | Editeur de permissions en modal; spec de rendu | Non | Matrice roles a verifier en navigateur |
| `/admin/types-credits` | Administrateur, UC-065 | Edition produit en modal | Non | Grille/table a inspecter visuellement |
| `/admin/pieces-requises` | Administrateur, UC-066 | Ajout/modification en modal; spec de rendu | Non | Controls et erreurs a inspecter |
| `/admin/habilitations` | Administrateur, UC-067 | Edition en modal | Non | Verification visuelle manquante |
| `/admin/parametres` | Administrateur, UC-068 | Edition en modal | Non | Verification visuelle manquante |
| `/admin/audit` | Administrateur, UC-069 | Filtres API conserves | Non | Filtres encore propres au module; verification visuelle |
| `/admin/assurances` | Administrateur, UC-070 | CRUD en modal, ConfirmDialog, tests taux | Non | Verification visuelle manquante |
| `/forbidden`, `/**` | Systeme | Routes de repli existantes | Non | Inspecter les etats d'erreur |

## Matrice roles / acces

| Role | Espaces principaux declares par les routes | Etat visuel |
|---|---|---|
| CONSEILLER | Dashboard, clients, simulations, dossiers, credits, suivi post-octroi selon UC | Non verifie en navigateur |
| ANALYSTE | Dashboard, instruction, decisions, dossiers consultables, suivi autorise | Non verifie en navigateur |
| RESPONSABLE | Dashboard, supervision, decisions, signatures, post-octroi selon UC | Non verifie en navigateur |
| ADMINISTRATEUR | Dashboard, modules de consultation autorises, administration | Non verifie en navigateur |

## Verification visuelle partielle

- Capture et inspection de `/login` a 1440 px et 390 px dans Chrome headless; fichiers dans `captures/`.
- A 390 px, le contenu est rogne horizontalement dans la capture. Le correctif CSS tente sur le conteneur d'authentification n'a pas encore ete confirme comme resolut; cette vue reste non validee.
- Les routes metier protegees et les quatre roles ne sont pas accessibles sans identifiants de test; aucune capture de dashboard/metier n'est presente.

## Verifications executees

- `npm.cmd test` — 96 tests reussis dans ChromeHeadless apres les changements de filtres, onglets, remboursements et confirmation de cloture.
- `npm.cmd run build` — reussi le 8 decembre 2026; bundle initial de 755,12 kB, au-dessus du budget configure de 500 kB de 255,12 kB. Le budget n'a pas ete augmente.
- `git diff --check` — execute apres les changements; aucune erreur de whitespace.

## Bloqueurs d'acceptation

1. Reorganiser les formulaires inline encore listes dans la colonne « Reste notable » et verifier la protection contre doubles soumissions.
2. Retirer ou harmoniser les styles locaux redondants apres migration des vues, en conservant les styles specifiques utiles.
3. Inspecter toutes les routes avec des sessions representant les quatre roles aux largeurs 1366, 1440, 1920, tablette et mobile; capturer les vues principales et relever la console.
4. Relancer la suite Angular et le build de production apres les corrections restantes; surveiller le budget existant sans l'augmenter.
5. Les tests Angular n'exercent pas un backend connecte. Les permissions API et effets metier restent a verifier selon les scenarios existants, sans modifier leur autorite serveur.

Le Bloc 6 n'est pas commence. Aucun push ni merge n'a ete effectue.
