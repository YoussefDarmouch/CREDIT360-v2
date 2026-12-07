## Validation et implémentation — 6 décembre 2026

L'utilisateur a validé la matrice et autorisé son application. V020 synchronise les attributions de rôle sans modifier les restrictions DENY individuelles ni les données métier. Les lectures d'assurance et de certificat utilisent les permissions distinctes UC-071 et UC-072. UC-010 est en lecture pour les quatre rôles, avec création réservée au CONSEILLER et à l'ADMINISTRATEUR. Les contrats et signatures sont accessibles en lecture via UC-013; la génération reste réservée au CONSEILLER, les OTP/signatures du personnel au CONSEILLER et au RESPONSABLE, et la mise en place au RESPONSABLE/ADMINISTRATEUR sans substitution de signature.

# Espaces métier et matrice des permissions par rôle

**Statut :** conception révisée selon les décisions explicites de l'utilisateur; en attente de validation finale avant toute modification applicative.  
**Périmètre :** rôles CONSEILLER, ANALYSTE, RESPONSABLE et ADMINISTRATEUR, y compris les fonctions post-octroi existantes. Le Bloc 6 n'est pas couvert.

## 1. Références et décisions prioritaires

1. `docs/CAHIER_DES_CHARGES_CONCEPTION_BDD.md` est la référence métier prioritaire; son §4.2 décrit les espaces par rôle.
2. L'utilisateur a déjà retenu le profil Analyste limité du §4.2 lorsque le §4.3 diverge. L'Analyste n'effectue donc aucune mutation commerciale.
3. Les décisions explicites de cette révision précisent la séparation des responsabilités : le CONSEILLER porte la relation client et la constitution du dossier; l'ANALYSTE instruit et décide dans son habilitation; le RESPONSABLE supervise, décide et porte les opérations post-octroi; l'ADMINISTRATEUR gère le référentiel et les opérations explicitement permises sans se substituer aux signataires métier.
4. Les UC existants sont conservés comme références. Si leur sémantique fusionne lecture et mutation, la lacune est signalée; aucune permission UC nouvelle n'est inventée par ce document.
5. RBAC et restrictions individuelles DENY restent en vigueur. Les restrictions peuvent réduire les permissions du rôle, mais ne peuvent jamais les étendre. Le backend reste l'autorité.
6. RG-20 interdit au créateur d'une opération financière de l'approuver. D-03 reste ouverte; UC-031 (ajourner) et UC-032 (reprendre après ajournement) restent inactifs et non attribués.

Les écarts assumés par rapport au cahier sont recensés en section 7. La validation finale de ce document doit confirmer la matrice et les évolutions de référentiel nécessaires avant tout changement de code ou de base.

## 2. Symboles et règles communes

| Symbole | Sens |
|---|---|
| ✅ | Action permise au rôle, sous réserve des permissions effectives, du périmètre et de l'état métier. |
| 👁️ | Consultation seule; n'autorise aucune mutation liée. |
| ❌ | Action interdite à ce rôle dans le modèle cible. |
| H | Action financière possible uniquement si l'habilitation active du rôle couvre le montant et la période. H n'est pas une permission à lui seul. |

Une restriction DENY effective transforme une action ✅ ou H en refus. Les routes Angular et menus reflètent ces droits mais ne les garantissent pas. Chaque requête backend revérifie rôle, permission effective, périmètre, statut, version/concurrence et habilitation applicable.

Les décisions financières sont en MAD. Les seuils initiaux documentés (Analyste 500 000 MAD, Responsable 2 000 000 MAD, Administrateur 999 999 999 MAD comme plafond de démonstration) sont administrables et ne doivent pas être codés en dur. Le Conseiller n'a pas de pouvoir de décision financière. L'escalade ne vaut pas approbation. L'Administrateur ne peut ni contourner l'habilitation ni s'auto-approuver.

Dans les tableaux, C = CONSEILLER, A = ANALYSTE, R = RESPONSABLE, M = ADMINISTRATEUR. Les chemins API sont relatifs à `/api/v1`. Les routes et endpoints indiquent l'existant relevé; une mention « cible à intégrer » est une évolution de navigation, pas une page fictive déjà disponible.

## 3. Sidebars et contenu des pages par rôle

Seules les pages réellement disponibles et les actions autorisées sont affichées. Une page partagée peut servir plusieurs rôles, mais son contenu, ses actions, ses filtres et son titre de contexte suivent la matrice ci-dessous.

### 3.1 CONSEILLER

1. **Pilotage** — Tableau de bord : statistiques réelles de ses clients, simulations et dossiers accessibles; aucune donnée globale non autorisée.
2. **Relation client** — Clients : rechercher/consulter dans son périmètre, créer et modifier selon UC-007/009. Simulations : créer et consulter ses simulations, produits actifs et résultats calculés par le serveur.
3. **Dossiers** — Nouveau dossier; Mes dossiers : créer/reprendre un brouillon, modifier avant soumission, gérer les pièces, répondre aux compléments, soumettre un dossier complet. Aucun accès à l'instruction ou à la décision.
4. **Contrat** — Dans le détail d'un dossier accepté : générer une version du contrat et signer en qualité de CONSEILLER; le conseiller ne signe que sous sa propre identité.
5. **Suivi post-octroi** — Crédits et échéanciers en consultation; Impayés et action de recouvrement dans son périmètre; Recharges en simulation uniquement; demandes de mainlevée et consultation du certificat; proposition/souscription d'assurance.
6. **Compte** — Mon profil; Déconnexion.

Les rapports UC-061 n'ont pas de route/page opérationnelle confirmée; ne pas afficher de lien mort.

### 3.2 ANALYSTE

1. **Pilotage** — Tableau de bord d'analyse, calculé à partir des dossiers accessibles.
2. **Instruction** — Dossiers à analyser; Mes dossiers affectés; Décisions à examiner : prise en charge, consultation, analyse financière, demande/clôture de complément et décision/escalade selon habilitation.
3. **Consultation** — Clients et simulations en lecture seule; dossiers/pièces/historique nécessaires à l'instruction; crédits/échéanciers, impayés et assurances en lecture seule; simulation de recharge.
4. **Compte** — Mon profil; Déconnexion.

Aucune création ou modification de client/simulation/dossier, aucun dépôt/retrait de pièce, aucune soumission/annulation, aucune réponse au complément, aucune action de recouvrement, aucune demande/décision de recharge ou mainlevée, aucune mutation d'assurance et aucune signature métier.

### 3.3 RESPONSABLE

1. **Pilotage** — Tableau de bord de supervision et indicateurs réels dans son périmètre.
2. **Supervision** — File à superviser; Mes dossiers affectés; Décisions à examiner : consultation, analyse, décision et escalade selon les habilitations.
3. **Relation client** — Clients et simulations en consultation seule.
4. **Dossiers** — Liste/détail, pièces, historique et suivi des compléments en consultation/instruction autorisée; aucune création ni modification commerciale de dossier.
5. **Contrat et mise en place** — Signature RESPONSABLE sous sa propre identité; mise en place seulement après les signatures requises et contrôles applicables.
6. **Crédits et suivi post-octroi** — Crédits/échéanciers; remboursements simulés; clôture; impayés et recouvrement; demandes, décisions et exécution des recharges; demandes, décisions et délivrance des mainlevées; gestion des assurances.
7. **Compte** — Mon profil; Déconnexion.

### 3.4 ADMINISTRATEUR

1. **Pilotage** — Tableau de bord administratif et métier selon les données réellement accessibles.
2. **Métier en consultation/supervision** — Clients et simulations; dossiers, pièces et historiques; files d'analyse et décisions; crédits, échéanciers, impayés, recharges, mainlevées et assurances selon la matrice. Aucune création/modification de dossier commercial.
3. **Décisions/opérations autorisées** — Décisions dans l'habilitation, opérations post-octroi expressément attribuées au rôle et fonctions d'administration. Aucune signature à la place du CONSEILLER, du RESPONSABLE ou du CLIENT.
4. **Administration** — Utilisateurs; rôles/permissions; produits; pièces requises; habilitations financières; paramètres système; audit; catalogue des taux d'assurance (UC-070).
5. **Compte** — Mon profil; Déconnexion.

## 4. Matrice complète Fonctionnalité × rôle × UC × routes/API

### 4.1 Accès, clients et simulations

| Fonctionnalité / type | UC | Angular | API backend observée | C | A | R | M | Conditions métier et séparation |
|---|---:|---|---|:---:|:---:|:---:|:---:|---|
| Connexion | 001 | `/login` | `POST /auth/login` | ✅ | ✅ | ✅ | ✅ | Authentification ouverte aux quatre rôles; aucun accès métier avant session valide. |
| Déconnexion | 002 | action commune | `POST /auth/logout` | ✅ | ✅ | ✅ | ✅ | Révoquer la session courante. |
| Profil | 005–006 | `/profil` | `GET /auth/me`, `POST /auth/change-password` | 👁️/✅ | 👁️/✅ | 👁️/✅ | 👁️/✅ | Chaque rôle consulte son profil et change son propre mot de passe. |
| Tableau de bord | 060 | `/home/:role`, `/admin/dashboard` | API dashboard par domaine | 👁️ | 👁️ | 👁️ | 👁️ | Indicateurs SQL réels; le périmètre et l'agrégation dépendent du rôle. |
| Consulter/rechercher clients | 008 | `/clients` | `GET /clients`, `GET /clients/{id}` | 👁️ | 👁️ | 👁️ | 👁️ | C : clients créés par lui ou liés à ses dossiers; A/R/M selon périmètre autorisé. Filtrer avant pagination. |
| Créer client | 007 | `/clients` (formulaire) | `POST /clients` | ✅ | ❌ | ❌ | ✅ | CIN saisie manuellement, normalisée/validée, unique; aucun générateur métier. |
| Modifier client | 009 | `/clients/:id` | `PATCH /clients/{id}` | ✅ | ❌ | ❌ | ✅ | Périmètre, `If-Match`; identité officielle non modifiable dans le workflow ordinaire. |
| Réaliser simulation | 010 | `/simulations` | `POST /simulations` | ✅ | ❌ | ❌ | ✅ | Produit actif, client accessible, bornes du catalogue; calcul serveur et snapshots. A/R ne peuvent pas créer une simulation. |
| Consulter simulation | 010 | `/simulations` (historique/détail) | `GET /api/v1/simulations`, `GET /api/v1/simulations/{id}` | 👁️ | 👁️ | 👁️ | 👁️ | C/A/R/M consultent leurs simulations selon le périmètre; UC-010 reste un identifiant commun, la création POST est contrôlée par rôle C/M. |

### 4.2 Dossiers, pièces, analyse et décision

| Fonctionnalité / type | UC | Angular | API backend observée | C | A | R | M | Conditions métier et séparation |
|---|---:|---|---|:---:|:---:|:---:|:---:|---|
| Créer un brouillon | 011 | `/dossiers/nouveau` | `POST /dossiers` | ✅ | ❌ | ❌ | ❌ | Client accessible, produit actif; décision utilisateur excluant R/M est une dérogation au périmètre antérieur. |
| Lister/consulter dossiers | 012–013 | `/dossiers`, `/dossiers/:reference` | `GET /dossiers`, `GET /dossiers/{ref}` | 👁️ | 👁️ | 👁️ | 👁️ | C : ses dossiers; A : instruction/consultation; R : supervision; M : consultation/supervision, sans mutation commerciale. |
| Modifier brouillon | 014 | `/dossiers/:reference` | `PATCH /dossiers/{ref}` | ✅ | ❌ | ❌ | ❌ | Seulement C propriétaire en `A_COMPLETER`, version correcte. R/M et A interdits. |
| Déposer une pièce | 015 | détail dossier | `POST /dossiers/{ref}/pieces` | ✅ | ❌ | ❌ | ❌ | C propriétaire, état/document autorisé; type, contenu et taille contrôlés. |
| Retirer une pièce | 016 | détail dossier | `DELETE /dossiers/{ref}/pieces/{id}` | ✅ | ❌ | ❌ | ❌ | C propriétaire, dossier modifiable; retrait tracé, pas d'effacement non autorisé. |
| Consulter/télécharger pièce | 017 | détail dossier | `GET /dossiers/{ref}/pieces/{id}/contenu` | 👁️ | 👁️ | 👁️ | 👁️ | Dossier accessible; flux privé; jamais de chemin disque exposé. |
| Soumettre dossier complet | 018 | détail dossier | `POST /dossiers/{ref}/soumettre` | ✅ | ❌ | ❌ | ❌ | C propriétaire; `A_COMPLETER`; toutes pièces obligatoires valides. |
| Annuler brouillon | 019 | détail dossier | `POST /dossiers/{ref}/annuler` | ✅ | ❌ | ❌ | ❌ | C propriétaire; `A_COMPLETER`, motif requis. |
| Consulter file d'analyse | 020 | `/analyses/a-traiter` | `GET /analyses/a-traiter` | ❌ | 👁️ | 👁️ | 👁️ | Files d'instruction/supervision, filtrées selon responsabilité. |
| Prendre/libérer dossier | 021–022 | files d'analyse | endpoints prise en charge/libération | ❌ | ✅ | ✅ | ✅ | Affectation exclusive, permission et statut vérifiés. |
| Analyser/terminer analyse | 023–024 | `/analyses/mes-dossiers`, `/analyses/dossier/:reference` | endpoints d'analyse | ❌ | ✅ | ✅ | ✅ | Dossier affecté ou relevant de supervision; pas de mutation commerciale du dossier. |
| Demander complément | 025 | détail analyse | endpoint complément du dossier | ❌ | ✅ | ✅ | ✅ | Analyse en état autorisé; demande et motif historisés. |
| Répondre au complément | 026 | détail dossier conseiller | endpoint réponse complément | ✅ | ❌ | ❌ | ❌ | C propriétaire; état `COMPLEMENT_REQUIS`; réponse et pièces associées tracées. |
| Clôturer complément | 027 | détail analyse | endpoint clôture complément | ❌ | ✅ | ✅ | ✅ | Après réception et contrôle des éléments. |
| Consulter habilitation / rôle requis | 028 | détail décision | endpoint décision/habilitation | 👁️ | 👁️ | 👁️ | 👁️ | Source serveur, montants MAD, dates d'effet; ne déclenche pas une décision. |
| Valider/refuser décision financière | 029–030 | `/analyses/decisions`, `/analyses/dossier/:reference` | endpoints décision valider/refuser | ❌ | H | H | H | Statut admissible, permission effective, habilitation active couvrant le montant; refus selon les règles du UC. RG-20 interdit l'auto-validation financière. |
| Escalader décision | 033 | décision dossier | endpoint escalade | ❌ | H | H | H | Escalade vers habilitation supérieure disponible; elle ne vaut pas validation. |
| Ajourner / reprendre ajournement | 031–032 | aucune route active | aucune action active | ❌ | ❌ | ❌ | ❌ | Inactifs; D-03 ouverte; ne pas coder ni afficher. |

### 4.3 Contrat et mise en place

| Fonctionnalité / type | UC | Angular | API backend observée | C | A | R | M | Conditions métier et séparation |
|---|---:|---|---|:---:|:---:|:---:|:---:|---|
| Générer/versionner contrat | 034 | détail dossier accepté | endpoint contrat/version PDF | ✅ | ❌ | ❌ | ❌ | Conseiller prépare le document; version précédente et empreinte préservées; confirmation avant nouvelle version. |
| Initier l'envoi OTP | 035 | panneau signatures | endpoints challenge OTP | ✅ | ❌ | ✅ | ❌ | Un acteur ne peut initier/signifier que le parcours de signature métier prévu; OTP expirant, usage unique, essais limités; aucun secret dans la réponse API. |
| Signer en qualité de Conseiller | 036 | panneau signatures | endpoint confirmation de signature | ✅ | ❌ | ❌ | ❌ | Identité du signataire vérifiée; le rôle M ne peut pas se substituer au signataire C. |
| Signer en qualité de Responsable | 036 | panneau signatures | endpoint confirmation de signature | ❌ | ❌ | ✅ | ❌ | Identité du signataire vérifiée; le rôle M ne peut pas se substituer au signataire R. |
| Signature Client | 036 | `/signature/client` | endpoint challenge/confirmation client | signature externe | — | — | — | Le challenge est lié au contrat/version courante; aucune signature par un employé au nom du client. |
| Mise en place | 037 | détail dossier signé | endpoint mise en place simulée | ❌ | ❌ | ✅ | ✅ | Seulement après les trois signatures valides et contrôles d'état; simulation sans déblocage bancaire réel; idempotence. Admin peut déclencher l'opération autorisée, jamais produire une signature manquante. |

### 4.4 Crédits et opérations post-octroi

| Fonctionnalité / type | UC | Angular | API backend observée | C | A | R | M | Conditions métier et séparation |
|---|---:|---|---|:---:|:---:|:---:|:---:|---|
| Consulter crédit/échéancier | 038–039 | `/credits` | `GET /credits`, `GET /credits/{ref}/echeances` | 👁️ | 👁️ | 👁️ | 👁️ | C limité à son portefeuille; aucun droit de mutation déduit de la consultation. |
| Enregistrer remboursement simulé | 040 | `/credits` détail | `POST /credits/{ref}/remboursements` | ❌ | ❌ | ✅ | ✅ | Crédit/échéance valides, montant conforme, audit et transaction; aucun paiement réel. |
| Clôturer crédit | 041 | `/credits` détail | `POST /credits/{ref}/cloturer` | ❌ | ❌ | ✅ | ✅ | Solde principal/intérêts réglé, aucune opération en attente; état contrôlé. |
| Détecter les retards | 042 | tâche système | traitement interne | — | — | — | — | Fonction système; aucun bouton utilisateur. |
| Consulter impayés | 043 | `/impayes` | `GET /impayes`, documents/actions associés | 👁️ | 👁️ | 👁️ | 👁️ | Données limitées au périmètre métier de chaque utilisateur. |
| Enregistrer action de recouvrement | 044 | `/impayes` détail | `POST /impayes/{alertId}/actions` | ✅ | ❌ | ✅ | ✅ | C/R/M dans leur périmètre; action tracée. Analyste consulte seulement. |
| Simuler recharge | 045 | `/recharges` | `POST /recharges/simuler`, GET crédits/échéances/dossiers éligibles | ✅ | ✅ | ✅ | ✅ | Simulation uniquement; les sélecteurs sont des lectures sous UC-045; pas de demande ni mouvement de fonds. |
| Consulter demandes de recharge | 046 | `/recharges` | `GET /recharges` | ❌ | ❌ | 👁️ | 👁️ | File de supervision réservée à R/M sous UC-046; C/A ne voient que les moyens de simulation UC-045. |
| Créer demande de recharge | 046 | `/recharges` | `POST /recharges` | ❌ | ❌ | ✅ | ✅ | Le créateur n'approuve pas la même demande; éligibilité, allocations explicites et limites recalculées. |
| Valider/refuser recharge | 047–048 | `/recharges` détail | `POST /recharges/{ref}/valider`, `/refuser` | ❌ | ❌ | H | H | Habilitation active, demande admissible, décideur différent du créateur (RG-20); refus motivé/audité. |
| Exécuter recharge simulée | 049 | `/recharges` détail | `POST /recharges/{ref}/executer` | ❌ | ❌ | ✅ | ✅ | Demande validée; allocations explicites; recalcul backend; transaction/idempotence; aucune exécution réelle. |
| Demander mainlevée | 050 | `/mainlevees` | `GET /mainlevees/credits`, `GET /credits/{ref}/garanties`, `POST /mainlevees` | ✅ | ❌ | ✅ | ✅ | Garantie/crédit accessibles; conditions du UC. Analyste n'a pas de mutation mainlevée. |
| Valider/refuser mainlevée | 051–052 | `/mainlevees` détail | `POST /mainlevees/{ref}/valider`, `/refuser` | ❌ | ❌ | ✅ | ✅ | Responsable/Admin selon état et permission; motif/audit selon action. |
| Délivrer mainlevée | 053 | `/mainlevees` détail | `POST /mainlevees/{ref}/delivrer` | ❌ | ❌ | ✅ | ✅ | Responsable/Admin; préconditions du UC et statut de garantie contrôlés. |
| Consulter/télécharger certificat | 072 | `/mainlevees` détail | `GET /mainlevees/{ref}/certificat` | 👁️ | ❌ | 👁️ | 👁️ | C/R/M selon périmètre; UC-072 est distinct de la délivrance UC-053.
| Consulter assurance | 071 | `/assurances` | `GET /assurances`, crédits, types et documents | 👁️ | 👁️ | 👁️ | 👁️ | Lecture seule pour les quatre rôles; UC-071 distinct des mutations UC-054 à UC-057.
| Proposer assurance | 054 | `/assurances` | `POST /assurances` | ✅ | ❌ | ✅ | ✅ | Crédit actif, offre/taux configuré et règles applicables. |
| Souscrire assurance | 055 | `/assurances` détail | `POST /assurances/{ref}/souscrire` | ✅ | ❌ | ✅ | ✅ | Consentement/document requis, état `PROPOSEE`; action historisée. |
| Activer/résilier assurance | 056–057 | `/assurances` détail | `POST /assurances/{ref}/activer`, `/resilier` | ❌ | ❌ | ✅ | ✅ | États admissibles, motif éventuel et audit; taux selon catalogue administré. |
| Notifications | 058–059 | centre de notifications | API notifications | 👁️/✅ | 👁️/✅ | 👁️/✅ | 👁️/✅ | Chaque rôle consulte et marque ses propres notifications. |
| Exporter rapport | 061 | route/page non confirmée | endpoint non confirmé | 👁️ | 👁️ | 👁️ | 👁️ | UC existant, mais contrat et route à documenter avant affichage d'un lien. |

### 4.5 Administration

| Fonctionnalité / type | UC | Angular | API backend observée | C | A | R | M | Conditions métier |
|---|---:|---|---|:---:|:---:|:---:|:---:|---|
| Créer/modifier utilisateur | 062–063 | `/admin/utilisateurs` | API du contrôleur Admin correspondant (chemin exact à confirmer dans le contrat API) | ❌ | ❌ | ❌ | ✅ | Person/User transactionnels; garde-fou dernier administrateur; secrets jamais exposés. |
| Modifier rôles/permissions | 064 | `/admin/roles` | API du contrôleur Admin correspondant (chemin exact à confirmer dans le contrat API) | ❌ | ❌ | ❌ | ✅ | Permissions validées; restrictions DENY seulement; permissions critiques et audit protégés. |
| Gérer catalogue de crédit | 065 | `/admin/types-credits` | API du contrôleur Admin correspondant (chemin exact à confirmer dans le contrat API) | ❌ | ❌ | ❌ | ✅ | Versionnement et snapshots préservés. |
| Gérer pièces requises | 066 | `/admin/pieces-requises` | API du contrôleur Admin correspondant (chemin exact à confirmer dans le contrat API) | ❌ | ❌ | ❌ | ✅ | Configuration future; checklist des dossiers existants préservée. |
| Modifier habilitations financières | 067 | `/admin/habilitations` | API du contrôleur Admin correspondant (chemin exact à confirmer dans le contrat API) | ❌ | ❌ | ❌ | ✅ | MAD, périodes d'effet, historique et contraintes serveur. |
| Modifier paramètres | 068 | `/admin/parametres` | API du contrôleur Admin correspondant (chemin exact à confirmer dans le contrat API) | ❌ | ❌ | ❌ | ✅ | Uniquement paramètres présents et autorisés. |
| Consulter audit | 069 | `/admin/audit` | API du contrôleur Admin correspondant (chemin exact à confirmer dans le contrat API) | ❌ | ❌ | ❌ | 👁️ | Consultation seule; aucune modification/suppression. |
| Consulter le catalogue des taux d'assurance | 070 | `/admin/assurances` | `GET /api/v1/admin/insurance-rates` | ❌ | ❌ | ❌ | 👁️ | ADMINISTRATEUR avec UC-070 effectif; lecture du catalogue seulement. |
| Créer/modifier un taux d'assurance | 070 | `/admin/assurances` | `PUT /api/v1/admin/insurance-rates/{type}` | ❌ | ❌ | ❌ | ✅ | Création si absent; `If-Match` obligatoire à la modification; taux annuel en pourcentage; audit et historique V019 append-only. |
| Désactiver/réactiver un taux d'assurance | 070 | `/admin/assurances` | `PUT /api/v1/admin/insurance-rates/{type}` | ❌ | ❌ | ❌ | ✅ | Confirmation utilisateur, `If-Match`, audit et historique conservé; un taux désactivé n'est plus proposé pour une nouvelle assurance. |
| Supprimer physiquement un taux d'assurance | 070 | `/admin/assurances` | `DELETE /api/v1/admin/insurance-rates/{type}` | ❌ | ❌ | ❌ | ✅ | `If-Match` obligatoire; autorisé si aucune assurance ne référence le taux. L'historique immuable V019 est conservé après suppression. Si le taux est utilisé, l'API refuse la suppression et propose la désactivation. Action auditée. |

## 5. Périmètres et conditions d'accès

| Rôle | Données accessibles |
|---|---|
| CONSEILLER | Clients qu'il a créés ou qui sont rattachés à ses dossiers; ses simulations; dossiers dont il est propriétaire; pièces, crédits, échéances, impayés, recharges, garanties/mainlevées, certificats et assurances liés à ces objets. Un identifiant connu ne donne jamais accès à un objet hors périmètre. |
| ANALYSTE | Clients/simulations en consultation selon le périmètre métier autorisé; dossiers soumis/affectés et données nécessaires à l'analyse; crédits, échéances, impayés et assurances en consultation. Aucune mutation commerciale ni post-octroi. |
| RESPONSABLE | Dossiers et analyses relevant de la supervision; clients/simulations en lecture; crédits et objets post-octroi dans son périmètre de supervision/exécution. Les décisions financières requièrent une habilitation active. |
| ADMINISTRATEUR | Données de configuration et administration; consultation/supervision métier et opérations post-octroi prévues dans la matrice. Pas de mutation commerciale des dossiers et pas de substitution aux signataires. Les autres contrôles serveur restent actifs. |

`person` décrit l'identité professionnelle d'un utilisateur interne; les personnes clientes relèvent des entités métier Client et ne doivent pas être confondues avec `person`.

## 6. Conditions métier et workflows

- **Dossiers :** seul le CONSEILLER crée/modifie le dossier commercial, dépose/retire ses pièces, répond au complément et soumet le dossier complet. ANALYSTE/RESPONSABLE/ADMINISTRATEUR consultent et réalisent uniquement les actions d'instruction/décision listées. Aucun rôle ne contourne les états; `A_COMPLETER` et `COMPLEMENT_REQUIS` conditionnent les actes correspondants.
- **Instruction :** l'ANALYSTE instruit, demande un complément et décide dans les limites de son habilitation. Le RESPONSABLE supervise, analyse/décide et prend le relais selon habilitation. L'ADMINISTRATEUR peut superviser/analyser/décider selon habilitation mais ne peut pas éditer le dossier commercial.
- **Décisions :** valider/refuser/escalader uniquement lorsque le workflow et le statut le permettent. Les habilitations sont configurées côté administration, exprimées en MAD et évaluées côté backend selon montant, rôle, état actif et dates d'effet. RG-20 s'applique à toute approbation financière de la même demande.
- **Contrat :** le CONSEILLER génère le contrat et effectue sa propre signature; le RESPONSABLE réalise sa propre signature; le CLIENT signe son challenge. La mise en place requiert les trois signatures courantes. L'ADMINISTRATEUR ne signe jamais au nom de l'un de ces acteurs; il peut seulement déclencher une opération administrative explicitement permise après satisfaction des contrôles.
- **Remboursement/clôture :** RESPONSABLE/ADMINISTRATEUR seulement; crédit et échéances doivent être dans l'état attendu. Clôture après règlement du solde dû et absence d'opération en attente.
- **Recharge :** tout rôle indiqué peut simuler; seul RESPONSABLE/ADMINISTRATEUR peut demander, approuver/refuser et exécuter. Les allocations par échéance sont explicites et recalculées par le serveur. Le demandeur ne peut pas approuver sa propre demande.
- **Mainlevée :** CONSEILLER demande et consulte le certificat; RESPONSABLE/ADMINISTRATEUR demandent, décident et délivrent selon les UC. Consulter le certificat n'est pas délivrer.
- **Garanties — choix PFE validés :** proposition facultative HYPOTHEQUE/GAGE par CONSEILLER; évaluation historisée par décideur autorisé; montant garanti lié à une décision de validation sous habilitation; confirmation documentaire par RESPONSABLE avant mise en place si exigée; blocage de mise en place si la preuve manque; rattachement unique au crédit. À la clôture, le suivi est ouvert automatiquement et de manière idempotente, sans auto-validation ni doublon avec un suivi manuel. Le certificat et la radiation externe sont des étapes distinctes; le PFE n'effectue aucune formalité juridique. Ces règles sont des choix de conception PFE et ne sont pas présentées comme des exigences réglementaires marocaines.
- **Assurance :** ANALYSTE consulte seulement; CONSEILLER/RESPONSABLE/ADMINISTRATEUR proposent et souscrivent; RESPONSABLE/ADMINISTRATEUR activent/résilient. Les taux sont administrés. Convention déjà validée : taux annuel en %, prime mensuelle = capital × taux / 1200.
- **D-03 :** aucun ajournement/reprise UC-031/032 actif tant que la reprise après ajournement n'est pas validée.

Workflow principal : CONSEILLER crée client/simulation et dossier, complète les pièces puis soumet; ANALYSTE instruit, demande un complément si nécessaire et prend une décision dans son habilitation; le CONSEILLER répond au complément; le RESPONSABLE supervise et prend les décisions dépassant l'habilitation applicable; après acceptation, le CONSEILLER génère et signe le contrat, le RESPONSABLE signe en son nom, le CLIENT signe via OTP, puis l'opération autorisée de mise en place est déclenchée. Ensuite, les opérations post-octroi suivent la section 4.4 et leurs états distincts.

## 7. Dérogations au cahier des charges et lacunes UC

Ces dérogations résultent des décisions explicites de l'utilisateur dans cette révision. Elles priment pour la cible après validation du présent document; elles ne sont pas encore répercutées dans les UC ou le code.

| ID | Dérogation / lacune | Référence affectée | Formalisation requise avant implémentation |
|---|---|---|---|
| D-09-01 | RESPONSABLE ne crée/modifie pas les dossiers commerciaux, alors que le §4.2 lui permet création/modification si besoin et UC-011/014 donnent C/R/M. | §4.2; UC-011, UC-014 | Mettre la matrice UC et scénarios à jour; retirer R de création/modification dossier. |
| D-09-02 | ADMINISTRATEUR ne crée/modifie pas les dossiers commerciaux, alors que le §4.2 décrit un espace métier étendu et UC-011/014 donnent M. | §4.2; UC-011, UC-014 | Retirer M de UC-011/014; garder consultation/supervision et opérations autorisées. |
| D-09-03 | L'ANALYSTE peut consulter les simulations mais ne peut pas en créer; UC-010 regroupe actuellement simulation et consultation et l'autorise pour A. | UC-010 | Séparer les actions d'écriture et de lecture dans contrats/tests/permissions sans attribuer à A une mutation. Aucun nouvel identifiant UC n'est décidé ici. |
| D-09-04 | Le RESPONSABLE peut consulter clients/simulations mais ne peut pas créer de simulation; UC-010 l'autorise actuellement à simuler. | UC-010 | Même scission UC-010; supprimer la création R de la cible. |
| D-09-05 | L'ADMINISTRATEUR peut créer/consulter des simulations dans le cadre de la gestion métier demandée, mais ne crée/modifie aucun dossier commercial. | UC-010, UC-011/014 | Clarifier dans UC-010 la gestion simulation; maintenir M interdit à UC-011/014. |
| D-09-06 | Le CONSEILLER peut demander une mainlevée et consulter le certificat; la consultation ne doit pas autoriser délivrance. | UC-050/053 | UC-053 et endpoint certificat confondent actuellement délivrer et consulter; définir/attribuer une permission de lecture dans le référentiel avant changement backend. La décision fonctionnelle de lecture C est donnée. |
| D-09-07 | L'ANALYSTE peut consulter les assurances sans pouvoir les proposer/souscrire. | UC-054/055 | Les UC existants ne définissent pas une permission de lecture seule distincte; ajouter/valider cette distinction dans le référentiel avant attribution de permission. La décision fonctionnelle de lecture A est donnée. |
| D-09-08 | L'ADMINISTRATEUR n'effectue pas les signatures métier même si les UC-034 à UC-037/certaines API accordent M. | UC-034/035/036; partiellement UC-037 | Retirer M de la génération/signature/validation d'identité; conserver seulement l'exécution administrative UC-037 si autorisée et après signatures complètes. |
| D-09-09 | Les écrans/guards actuels ne matérialisent pas complètement la matrice stricte; certains rôles partagent pages/actions post-octroi. | `app.routes.ts`, navigation, composants | Aligner routes, menu, actions UI et `@PreAuthorize`/services sur ce document après validation; ne pas affaiblir les contrôles serveur. |
| D-09-10 | UC-070 (gestion du taux d'assurance) était utilisé par le code sans détail suffisant des opérations dans la matrice. | `docs/02-acteurs-permissions.md`, contrat API | Traité : UC-070 est référencé comme permission ADMINISTRATEUR dans `docs/02-acteurs-permissions.md`; la matrice, les endpoints et les règles de suppression/archivage sont détaillés ci-dessus et dans `docs/05-api.md`. |

La priorité du §4.2 reste appliquée pour les sujets non remplacés par une décision explicite. Les décisions de cette section constituent les dérogations explicites demandées et doivent être intégrées aux documents sources au moment de la validation finale.

## 8. État actuel et corrections de conception proposées

Constats issus de la revue des routes et contrôleurs existants :

- `/dossiers/nouveau`, `/dossiers` et `/dossiers/:reference` sont actuellement associés au rôle CONSEILLER dans Angular; il faut les rendre consultables par A/R/M selon cette matrice tout en gardant les actions d'écriture réservées à C.
- Le contrôleur/API Dossiers et les permissions UC-011/014 permettent aujourd'hui des écritures R/M selon la matrice antérieure; ces accès doivent être retirés côté serveur, pas seulement cachés dans Angular.
- UC-010 et son API confluent exécuter simulation et consulter historique; ils ne permettent pas de refléter correctement A/R en lecture seule. Scinder les autorités d'action dans le référentiel avant l'implémentation.
- Le formulaire recharge est partagé; la cible distingue clairement simulation pour C/A/R/M, création de demande et décision/exécution pour R/M seulement.
- L'API certificat utilise UC-053, qui signifie délivrer; ce contrôle doit séparer la lecture du certificat de sa délivrance.
- La consultation des assurances par A est exigée par la décision métier mais n'a pas de permission de lecture dédiée dans la matrice UC actuelle.
- L'espace Admin actuel ne contient pas toute la navigation métier/supervision prévue ici. Son accès métier cible doit rester distinct des actes de création/modification commerciale et des signatures.
- La sidebar analyste doit montrer ses lectures métier demandées tout en maintenant ses mutations commerciales refusées.
- Les boutons d'action Angular doivent vérifier permissions effectives, rôle, état et disponibilité serveur; le backend vérifie ces mêmes contraintes indépendamment.

## 9. Correspondance page/API et contenu des écrans

| Page / route cible | Rôles | Contenu et actions de la page | API/UC |
|---|---|---|---|
| `/clients` et `/clients/:id` | C : lecture/création/modification; A/R : lecture; M : gestion client | Recherche, filtres, pagination, fiche; formulaire création/modification seulement pour C/M; erreurs de périmètre/version visibles. | UC-007/008/009; `/clients` |
| `/simulations` | C/M : créer; A/R : consulter; tous selon périmètre | Choix produit actif/client accessible; détails de calcul et historique; aucun bouton créer pour A/R. | UC-010; `/simulations` |
| `/dossiers/nouveau` | C | Client/produit/simulation accessibles, brouillon et checklist; sauvegarde/reprise. | UC-011; `POST /dossiers` |
| `/dossiers` | C/A/R/M | Liste selon propriétaire, instruction ou supervision; filtre et recherche par périmètre. Pas d'action « Nouveau dossier » hors C. | UC-012; `GET /dossiers` |
| `/dossiers/:reference` | C/A/R/M | Sections informations, documents, analyse, décisions, contrat/signatures et historique filtrées par rôle/état; C seul modifie commercialement et répond au complément. | UC-013–037; `/dossiers/{ref}` et sous-ressources |
| `/analyses/a-traiter`, `/analyses/mes-dossiers` | A/R/M | Files, affectations, analyse et demandes de complément; décisions selon habilitation. | UC-020–027, 033; `/analyses/...` |
| `/analyses/decisions`, `/analyses/dossier/:reference` | A/R/M | Montant, habilitation effective, statut, actions valider/refuser/escalader; pas d'action ajourner/reprendre. | UC-028–033; API analyse/décision |
| `/credits` | C/A/R/M | Lecture crédit/échéancier; remboursement/clôture uniquement R/M. | UC-038–041; `/credits/...` |
| `/impayes` | C/A/R/M | Liste/alertes; C/R/M peuvent enregistrer le suivi recouvrement, A lecture seule. | UC-043/044; `/impayes...` |
| `/recharges` | C/A/R/M | Simulateur visible à tous; consultation selon périmètre; demande/validation/refus/exécution visibles à R/M seulement. | UC-045–049; `/recharges...` |
| `/mainlevees` | C/R/M | C demande et consulte certificat; R/M demandent, décident et délivrent. A exclu. | UC-050–053; `/mainlevees...` |
| `/assurances` | C/A/R/M | A lecture seule; C/R/M proposent et souscrivent; R/M activent/résilient. | UC-054–057; `/assurances...` |
| `/admin/*` | M | Utilisateurs, rôles/permissions, produits, documents requis, habilitations, paramètres, audit et catalogue des taux d'assurance (consultation, création, modification, activation/désactivation, suppression conditionnelle). | UC-062–070; `GET/PUT/DELETE /api/v1/admin/insurance-rates` |

Les pages de reporting UC-061 et les détails de contrat/taux non reliés à un contrat API confirmé restent sans lien de navigation jusqu'à définition de leur contrat; aucune donnée fictive n'est affichée.

## 10. Traçabilité et critères de validation avant code

La validation finale de cette conception devra être suivie d'une mise à jour cohérente de `docs/02-acteurs-permissions.md`, `docs/03-use-cases.md`, workflows, contrats API et `traceabilite.csv`. Tests d'acceptation requis pour chaque action :

- accès route/API permis et refusé par rôle et permission effective, avec restriction DENY et JWT déjà émis;
- données du périmètre et données hors périmètre, y compris accès direct et pagination;
- états valides/invalides et absence de mutation après refus;
- consultation distincte de création, modification, validation et exécution;
- habilitations sous/au-dessus/à la borne, période d'effet, escalade, séparation du demandeur et RG-20;
- signatures attachées à la bonne identité; administrateur incapable de signer au nom d'un signataire métier;
- rollback, audit, concurrence et idempotence pour les mutations financières;
- routes, sidebars, boutons, navigation et liens retour conformes à cette matrice.

## 11. Validation

Cette version formalise les décisions exprimées, sans les appliquer au code ni à la base. Aucune migration, permission SQL, API, route ou interface n'a été modifiée. Attendre la validation finale de l'utilisateur avant d'implémenter les dérogations et les séparations de permissions indiquées ici.



### Permissions de lecture ajoutées par V020

| UC | Usage | Acteurs | API | Permissions mutation distinctes |
|---|---|---|---|---|
| UC-071 | Consulter contrats d'assurance et options | C A R M | GET /api/v1/assurances, /credits, /types, /{ref}/documents | UC-054/055/056/057 restent les mutations selon rôle |
| UC-072 | Consulter/télécharger certificat de mainlevée délivré | C R M | GET /api/v1/mainlevees/{reference}/certificat | UC-053 reste la délivrance, réservée à R/M |

## Garanties — routes, responsabilités et conditions (V021)

| Fonction | UC | Page/route | API | Conseiller | Analyste | Responsable | Administrateur | Condition serveur |
|---|---:|---|---|---|---|---|---|---|
| Proposer à la création ou modifier une proposition | 073 | `/dossiers/nouveau`, `/dossiers/:reference/garanties` | `POST /dossiers`, `POST/PATCH /dossiers/{ref}/garanties` | ✅ | ❌ | ❌ | ❌ | Dossier dans le périmètre, statut constitution/complément; HYPOTHEQUE ou GAGE. |
| Consulter garanties, pièces et historique | 077 | `/dossiers/:reference/garanties` | `GET /dossiers/{ref}/garanties`, `GET .../justificatifs/{fileId}` | 👁️ | 👁️ | 👁️ | 👁️ | Permission effective et périmètre objet; documents liés au même dossier. |
| Évaluer et déposer preuve d'évaluation | 074 | `/dossiers/:reference/garanties` | `POST .../{id}/evaluations`, upload `type=EVALUATION` | ❌ | ✅ | ✅ | ✅ | Permission effective; évaluation append-only avec valeur/date/observations. |
| Exiger une garantie et fixer son montant | 075 | `/dossiers/:reference/garanties` | `POST .../{id}/exiger` | ❌ | H | H | H | Décision de validation de l'acteur et habilitation MAD active couvrant le montant. |
| Confirmer documentairement la constitution | 076 | `/dossiers/:reference/garanties` | `POST .../{id}/constitution` | ❌ | ❌ | ✅ | ❌ | Garantie exigée, dossier accepté, preuve dédiée, référence/date; uniquement avant mise en place. |
| Mettre en place avec garanties exigées | 037 | Détail du dossier accepté | `POST /dossiers/{ref}/mise-en-place` | ❌ | ❌ | H | H | Chaque garantie exigée doit être confirmée; rattachement unique au crédit dans la transaction. |
| Ouvrir le suivi de mainlevée à la clôture | système (UC-041/050) | `/mainlevees` | clôture crédit, création interne idempotente | 👁️ | ❌ | 👁️ | 👁️ | Chaque garantie active; demandeur = acteur de clôture; décision par un autre acteur. |
| Enregistrer la radiation externe | 078 | `/mainlevees` | `PUT /mainlevees/{ref}/radiation` | ❌ | ❌ | ✅ | ✅ | Certificat déjà délivré; référence/date/preuve exigées; aucun appel juridique externe. |

H signifie habilitation financière active requise. Ces rôles et transitions sont des choix de conception PFE validés; ils ne constituent pas une affirmation d'exigence réglementaire marocaine. Aucune garantie n'est exigée par un produit en l'absence de décision explicite.