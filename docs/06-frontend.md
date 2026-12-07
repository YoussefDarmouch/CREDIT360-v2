# Conception Frontend — Angular

Pour le catalogue des crédits, la page Types de crédits affiche `annual_rate` en pourcentage nominal annuel avec le symbole `%` (`4.500000` = `4,50 %`). Les montants sont affichés en MAD, les durées en mois, et le statut ainsi que la version sont visibles. La page Pièces requises distingue les exigences obligatoires et facultatives et conserve leur ordre. Les données viennent exclusivement des API; aucun catalogue de démonstration n'est codé dans Angular.

Un layout commun, sidebar construite à partir du catalogue de permissions, header avec notifications et profil. Login/reset hors layout. Pas de duplication de page par rôle. « Tous » = C/A/R/M. Routes proposées. Tout écran liste gère loading, vide, erreur, pagination, filtres; formulaire gère validation, conflit de version, erreur serveur, soumission en cours et succès. Boutons visibles si permission, actifs si allowedActions; retour 403/409 même si appel direct. Aucune donnée mock en production; badges démo explicites.

| Rôles | Page | Route | Contenu | Modules API |
|---|---|---|---|---|
| Tous | Tableau de bord | /dashboard | Indicateurs par périmètre, graphiques, tâches à traiter | Dashboard |
| C R M | Clients | /clients | Recherche, formulaire création/édition, dossiers associés | Client |
| C A R M | Simulations | /simulations | Produit, montant, durée, revenus, charges; résultats et éligibilité | Simulation |
| C R M | Nouveau dossier | /dossiers/nouveau | Identité, produit, conditions, sauvegarde brouillon | Dossier |
| C | Mes dossiers | /dossiers/mes-dossiers | Filtres statut/produit, référence, progression, accès détail | Dossier |
| A R M | Tous les dossiers | /dossiers | Liste filtrée, détail et historique | Dossier |
| Tous | Détail dossier (hors sidebar) | /dossiers/:ref | Onglets informations, simulation, pièces, analyse, décisions, contrat/signatures, historique; boutons allowedActions | Dossier Piece Analyse Complement Decision Document Signature |
| A R M | À analyser | /analyses/a-traiter | File EN_ANALYSE, prise en charge | Analyse |
| A R M | Mes analyses | /analyses/mes-dossiers | Dossiers affectés, calcul, complément, terminer | Analyse Complement |
| A R M | Décisions | /decisions | File EN_ATTENTE_DECISION, seuil, valider/refuser/ajourner/escalader | Decision |
| C R M | Signatures | /signatures | Contrats acceptés, signataires et progression, émission/confirmation selon identité | Document Signature |
| C R M | Mise en place | /mise-en-place | Dossiers signés, confirmation, statut opération et réconciliation | Credit |
| Tous | Suivi des crédits | /credits | Crédit, capital restant, échéancier, paiements, statut | Credit Remboursement |
| Tous | Impayés | /impayes | Retards, niveaux, actions permises, historique | Impaye |
| Tous | Recharges | /recharges | Simulation, demande, décision et exécution selon rôle | Recharge |
| C R M | Mainlevées | /mainlevees | Garanties, demandes, validation et certificat | Mainlevee |
| Tous | Assurances | /assurances | Propositions, souscriptions, activation, lecture analyste | Assurance |
| Tous | Reporting | /reporting | Filtres, période, aperçu et export | Rapport |
| Tous | Notifications (header) | /notifications | Liste personnelle, lecture, navigation | Notification |
| Tous | Profil (header) | /profil | Identité, mot de passe, déconnexion | Auth |
| M | Utilisateurs | /admin/utilisateurs | Liste, création, activation, rôle | Admin |
| M | Rôles et permissions | /admin/roles | Matrice et garde-fous | Admin |
| M | Types de crédit | /admin/types-credits | Bornes, taux, versions | Admin |
| M | Pièces requises | /admin/pieces-requises | Checklist par produit | Admin |
| M | Habilitations | /admin/habilitations | Plafonds, historique | Admin |
| M | Paramètres | /admin/parametres | Valeurs typées et justification | Admin |
| M | Audit | /admin/audit | Filtres, détails masqués | Admin |

## Sidebar par rôle
### Conseiller
- Tableau de bord
- Clients
- Simulations
- Nouveau dossier
- Mes dossiers
- Signatures
- Mise en place
- Suivi des crédits
- Impayés
- Recharges
- Mainlevées
- Assurances
- Reporting

### Analyste
- Tableau de bord
- Simulations
- Tous les dossiers
- À analyser
- Mes analyses
- Décisions
- Suivi des crédits
- Impayés
- Recharges
- Assurances
- Reporting

### Responsable
- Tableau de bord
- Clients
- Simulations
- Nouveau dossier
- Tous les dossiers
- À analyser
- Mes analyses
- Décisions
- Signatures
- Mise en place
- Suivi des crédits
- Impayés
- Recharges
- Mainlevées
- Assurances
- Reporting

### Administrateur
- Tableau de bord
- Clients
- Simulations
- Nouveau dossier
- Tous les dossiers
- À analyser
- Mes analyses
- Décisions
- Signatures
- Mise en place
- Suivi des crédits
- Impayés
- Recharges
- Mainlevées
- Assurances
- Reporting
- Utilisateurs
- Rôles et permissions
- Types de crédit
- Pièces requises
- Habilitations
- Paramètres
- Audit

## Écran dossier — comportements
A_COMPLETER : éditer, déposer, retirer, annuler, soumettre si propriétaire habilité. EN_ANALYSE : lecture et prise en charge par analyste. EN_COURS : analyse par affecté, complément, libération, terminer. COMPLEMENT_REQUIS : réponse et pièces ciblées par conseiller, clôture par analyste. EN_ATTENTE_DECISION : décision et escalade selon seuil. AJOURNE : reprise. ACCEPTE : contrat et challenges individuels. SIGNE : demande de mise en place. MIS_EN_PLACE/SOLDE/REFUSE/ANNULE : lecture métier; aucun bouton de transition arbitraire. Les onglets sensibles sont filtrés par permissions; les messages de conflit proposent rechargement de la version courante.

## Organisation
core/auth, guards, interceptors, api, layout/sidebar, layout/header, shared/forms, shared/tables, features/{clients,simulations,dossiers,analyses,decisions,signatures,credits,impayes,recharges,mainlevees,assurances,reporting,admin}. Lazy routes; services typés par module; un gestionnaire d'erreur commun. Pas de stockage persistant de JWT en localStorage par défaut; stratégie de session à valider.

## Phase 05.2 — Clients

Le parcours client réutilise V002 sans migration. La page `/clients` offre recherche, pagination et création; `/clients/:id` permet consultation et modification des coordonnées autorisées. Elle est enveloppée dans un layout métier à navigation fondée sur les permissions effectives. La route requiert UC-008, les commandes de création et modification vérifient UC-007/UC-009 côté backend. Chargement, vide, erreurs et conflits ont un état UI dédié; les données proviennent exclusivement de l'API. Aucun client de démonstration n'est fourni. Décisions et limites dans [phase05-clients.md](phase05-clients.md).

Dans le formulaire Clients, la CIN est une saisie obligatoire manuelle (maximum 40 caractères); aucune CIN n'est préremplie ou générée. Les valeurs artificielles sont réservées aux tests automatisés.

## Intégration actuelle de l’espace CONSEILLER

Les routes d’accueil par rôle (`/home/conseiller`, `/home/analyste`, `/home/responsable`, `/home/administrateur`) utilisent le layout métier partagé et son `router-outlet`. La sidebar expose Accueil, Mon profil et Déconnexion. Clients apparaît uniquement si la permission effective UC-008 est présente; la route `/clients` recontrôle cette permission, tandis que les actions de création et de modification suivent UC-007 et UC-009. L’API reste l’autorité finale et applique également ses propres contrôles. Les autres fonctionnalités métier de la sidebar de conception restent hors des phases déjà implémentées et ne sont pas présentées comme des pages disponibles.

## Bloc 3 — Espaces ANALYSTE et RESPONSABLE

Le layout métier affiche `Dossiers à traiter` avec UC-020, `Dossiers d'analyse` avec UC-020 et `Décisions` avec UC-028. Les routes contrôlent aussi le rôle et la permission effective. Les espaces ANALYSTE et RESPONSABLE présentent un dashboard réel, les files filtrables et un détail d'instruction. La page dossier permet les pièces privées, l'analyse et les compléments selon les permissions. Les décisions et l'escalade ne s'affichent qu'avec leurs UC respectifs et les limites d'habilitation reçues du backend. Le conseiller répond aux compléments dans sa fiche dossier avec UC-026. Aucun contrôle Angular ne remplace les validations d'autorité, d'affectation, d'état ou de seuil du backend.

UC-031/032 ne sont pas affichées; D-03 reste ouverte. Pas d'interface de signature, de contrat, ni de post-octroi dans ce bloc.

Le header métier intègre un panneau de notifications UC-058/059. La liste vient du serveur et reste limitée au compte connecté; le marquage comme lu est idempotent et l'erreur 403 est affichée sans masquer l'échec.

## Navigation post-octroi — Bloc 5

Les pages `/credits`, `/impayes`, `/recharges`, `/mainlevees` et `/assurances` réutilisent le layout métier. Les éléments de navigation et commandes sont conditionnés par les permissions effectives; l'API répète les contrôles. La page crédits permet de consulter l'échéancier, de saisir un paiement simulé avec affectations explicites par échéance et de demander la clôture quand le solde affiché est nul. L'interface expose les erreurs serveur et recharge les données après succès. `/admin/assurances` configure les taux annuels; elle affiche l'unité `%` et la formule mensuelle. Aucun taux ou dossier bancaire simulé n'est embarqué dans Angular.

## Détail unifié des dossiers — navigation par sections

Les vues conseiller (`/dossiers/:reference`) et instruction (`/analyses/dossier/:reference`) réutilisent une navigation de détail pour les informations, documents, analyse, décisions, contrat/signatures et historique. Le panneau contrat/signatures est partagé et ses actions suivent les permissions effectives UC-034 à UC-037 ainsi que le statut du dossier. Les détails d'instruction préservent la route de retour (`from`) depuis la file, les dossiers affectés ou les décisions. La génération d'une version ultérieure du contrat demande une confirmation; aucune signature existante n'est modifiée depuis le frontend.

## Navigation par rôle — séparation stricte validée
La sidebar partagée utilise une configuration distincte pour CONSEILLER, ANALYSTE, RESPONSABLE et ADMINISTRATEUR, filtrée par permissions effectives. L'ANALYSTE consulte clients, simulations, dossiers, crédits, impayés et assurances, mais ne reçoit pas les commandes commerciales ou post-octroi. Le RESPONSABLE dispose de la supervision, des contrats/signatures nécessaires à son rôle et des opérations post-octroi autorisées. L'ADMINISTRATEUR a les outils d'administration et les pages métier autorisées sans création/modification commerciale de dossier ni signature métier. Un raccourci « Contrats à suivre/à signer » filtre les dossiers acceptés et permet d'ouvrir leur détail sans URL manuelle. L'indication active distingue la liste filtrée de la liste générale.

Les écrans client, simulation, dossier, contrat, crédit et post-octroi vérifient aussi le rôle en plus de la permission effective pour éviter d'afficher les commandes d'une action interdite. Ces contrôles d'interface ne remplacent pas les contrôles de l'API.
## Layout partagé et navigation stable — 7 décembre 2026

Les routes métier et administratives rendent le même `ClientLayoutComponent`. La navigation est centralisée par rôle dans `layout/workspace-navigation.ts`, puis filtrée selon les permissions effectives; elle ne change donc pas entre deux pages du même rôle. Les catégories sont repliables et conservent un état actif lié à la route. La sidebar et le contenu principal défilent indépendamment; le profil et la déconnexion restent ancrés en bas de la sidebar sur grand écran. En mobile, le menu redevient une ligne navigable et la page utilise le défilement normal.

Validation : `npm.cmd test -- --watch=false` — 66 tests réussis, dont le parcours administrateur Utilisateurs → Simulations et les espaces des quatre rôles. `npm.cmd run build` — réussi; avertissement de budget initial Angular (654,51 kB pour 500 kB). Aucun changement d'API ou de permissions.

La scrollbar visible est masquée dans la navigation avec `scrollbar-width: none` et `nav::-webkit-scrollbar { display: none; }`. Le conteneur demeure focalisable au clavier et conserve le défilement natif; aucun espace n'est réservé à la scrollbar. Tests Angular : 66 réussis; build de production réussi.

### Garanties de dossier — V021

La création de dossier du CONSEILLER propose facultativement des garanties HYPOTHEQUE/GAGE. `/dossiers/:reference/garanties` affiche proposition, justificatifs privés et historique; la modification est réservée au CONSEILLER, l'évaluation et l'exigence aux rôles habilités, et la confirmation documentaire au seul RESPONSABLE disposant de UC-076. Les actions reflètent les permissions effectives; le serveur demeure l'autorité finale. Les catégories proposées à l'envoi sont limitées à celles admises au rôle courant. Les pièces se téléchargent uniquement dans le périmètre du dossier.

`/mainlevees` affiche l'origine automatique/manuelle du suivi, la délivrance et les éléments de radiation externe après émission du certificat. La page ne prétend pas accomplir une radiation auprès d'un registre.