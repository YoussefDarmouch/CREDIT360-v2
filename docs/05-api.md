# Contrat API de conception

Contrat détaillé réellement implémenté pour UC-010 (requête, réponses décimales, droits, historique et erreurs) : [phase05-simulation.md](phase05-simulation.md#contrat-rest).

## Extension identité Person / User — V012

`POST /api/v1/admin/utilisateurs` reçoit `firstName`, `lastName`, `professionalRegistration`, `professionalEmail`, `professionalPhone` (facultatif), `professionalFunction`, `roleCode`, `active` et `temporaryPassword`. Prénom, nom, matricule, email, fonction, rôle, état et mot de passe temporaire sont obligatoires pour les nouveaux comptes. `PATCH /api/v1/admin/utilisateurs/{id}` reçoit les mêmes champs professionnels, `roleCode`, `active` et `version`; les champs historiques manquants peuvent rester vides. Une collision d'email ou de matricule retourne 409, sans mutation. Les réponses utilisateur exposent les champs professionnels, `profilePhotoReference` si renseignée et `lastLoginAt`; elles n'exposent jamais `password_hash`. `GET /api/v1/auth/me` ajoute les champs professionnels disponibles au profil. `users.id` demeure l'identifiant dans le JWT et les sessions. Le stockage effectif d'une photo reste hors de cette version.
## Endpoints disponibles — PHASE 03 et PHASE 04

Le contrôleur livré expose `/api/v1/auth/csrf`, `/login`, `/refresh`, `/logout`, `/me`, `/change-password`, `/forgot-password` et `/reset-password`. Le refresh utilise exclusivement le cookie HttpOnly; les mutations requièrent un jeton CSRF. Les authorities UC sont chargées depuis SQL Server. DTO, cookies, réponses et limites sont documentés dans [phase03-authentication.md](phase03-authentication.md). Les contrats métier décrits ci-dessous restent des spécifications et ne sont pas implémentés.

### Administration livrée — PHASE 04

Le préfixe réel est `/api/v1/admin`. Chaque route est protégée côté serveur par la permission UC correspondante; le dashboard administratif exige aussi le rôle ADMINISTRATEUR car UC-060 sert au dashboard métier pour les autres rôles. Les données sont lues et modifiées via les tables existantes. La création et le reset d'un mot de passe demandent un mot de passe temporaire, imposent son changement à la prochaine connexion et révoquent les sessions après reset. UC-064 et UC-069 restent attribuées au rôle ADMINISTRATEUR. Le listing du dashboard ne concerne que les comptes et l'activité administrative.

| Fonction | Routes | Permission |
|---|---|---|
| Tableau de bord administratif | `GET /admin/dashboard` | UC-060 |
| Recherche et pagination utilisateurs | `GET /admin/utilisateurs` | UC-062 |
| Création utilisateur | `POST /admin/utilisateurs` | UC-062 |
| Modification utilisateur / reset temporaire | `PATCH /admin/utilisateurs/{id}`, `POST /admin/utilisateurs/{id}/reinitialisation-mot-de-passe` | UC-063 |
| Consultation et mise à jour des permissions | `GET /admin/roles/permissions`, `PUT /admin/roles/{role}/permissions` | UC-064 |
| Habilitations financières et historique | `GET /admin/habilitations`, `GET /admin/habilitations/{role}/historique`, `PUT /admin/habilitations/{role}` | UC-067 |
| Paramètres déjà présents en base | `GET /admin/parametres`, `PUT /admin/parametres/{key}` | UC-068 |
| Audit paginé en lecture seule | `GET /admin/audit` | UC-069 |
| Référentiel produits — liste/détail/modification | `GET /admin/types-credits`, `GET /admin/types-credits/{code}`, `PUT /admin/types-credits/{code}` | UC-065 |
| Référentiel pièces — liste et modifications ciblées | `GET /admin/types-credits/{code}/pieces-requises`, `PUT /admin/types-credits/{code}/pieces-requises` | UC-066 |

Les routes administratives de catalogue exigent le rôle `ADMINISTRATEUR` ainsi que UC-065 ou UC-066. La modification produit envoie `label`, `familyCode`, `annualRate`, `minAmount`, `maxAmount`, `minDurationMonths`, `maxDurationMonths`, `active` et `expectedVersion`; la réponse expose ces valeurs, le code immuable, `version` et `changedAt`. Les familles acceptées sont celles du cahier (`IMMOBILIER`, `CONSOMMATION`, `AUTO`, `PROFESSIONNEL`). `annualRate` est un pourcentage nominal annuel en `BigDecimal`, sérialisé comme chaîne décimale pour préserver la précision (`4.500000` signifie `4,50 %`). Pour une simulation, le taux mensuel décimal est `annualRate / 1200`. Les montants restent des chaînes décimales et la devise d'affichage est MAD.

Les modifications de pièces sont des opérations ciblées dans le tableau envoyé : `id=null` ajoute une exigence (version initiale 1), un `id` existant avec `expectedVersion` modifie cette ligne, et une ligne omise reste inchangée. `active=false` désactive l'exigence; aucune suppression physique n'est exposée. Les réponses comportent `id`, `productCode`, `label`, `required`, `displayOrder`, `active` et `version`. Chaque changement est transactionnel et audité. Une version attendue périmée retourne 409; bornes incohérentes, ordre négatif ou contenu invalide retournent 400.

L'API de consultation partagée, prévue pour les futurs parcours Clients/Simulation/Dossiers et conforme à la matrice du cahier, est `GET /api/v1/types-credits`, `GET /api/v1/types-credits/{code}` et `GET /api/v1/types-credits/{code}/pieces-requises`. Elle requiert une session authentifiée et ne retourne que les produits actifs et leurs exigences actives; elle est en lecture seule pour les quatre rôles. Aucun endpoint de création de produit n'est défini par UC-065. Les produits initiaux de démo viennent uniquement du seed V011 activé en dev/test.

Le MPD existant conserve les snapshots produits dans `credit_applications` et les snapshots d'exigences dans `application_requirements`; ces colonnes ne sont pas mises à jour par UC-065/066. En dev/test, les quatre produits `DEMO_*` et leurs 16 exigences sont initialisés par V011 depuis `classpath:db/demo-migration`; le profil prod ne charge que `classpath:db/migration`. Les entrées ne sont insérées que pour les produits créés par cette migration; une exécution répétée ne met pas à jour le catalogue ni ne restaure des exigences désactivées. Le détail libre des événements d'audit n'est pas exposé dans les DTO administratifs. D-12 est traité pour le référentiel démo; les conditions bancaires officielles restent non définies. D-03 reste ouvert et UC-032 inactif/non attribué.

Préfixe /api/v1. Routes proposées, non garanties compatibles V1. JSON camelCase, rôle dans réponse login en minuscules; montants décimaux en chaînes, dates ISO. Pagination page=0,size=20 (max 100), tri liste blanche. DTO distincts des entités. Erreur {code,message,fieldErrors,correlationId}. 400 validation, 401 session, 403 permission/périmètre, 404 ressource absente ou sous-ressource non associée, 409 état/version/conflit, 413 taille, 422 règle calcul, 429 limitation. GET 200, création 201, mutation 200 ou 204, traitement asynchrone 202. If-Match version sur modifications concurrentes; Idempotency-Key sur opérations financières. Aucun rôle/identité/solde fourni par le client ne fait autorité.

| UC | Méthode et route | Controller proposé | Rôles | Résultat / erreur spécifique |
|---|---|---|---|---|
| UC-001 | `POST /auth/login` | AuthController | Public | Session créée et rôle retourné; Identifiants invalides ou compte inactif: 401, aucune session |
| UC-002 | `POST /auth/logout` | AuthController | C A R M | Session révoquée; Session déjà révoquée: 401; aucune nouvelle session |
| UC-003 | `POST /auth/forgot-password` | AuthController | Public | 202 générique; jeton haché si compte actif; Adresse inconnue: même 202, aucun jeton créé |
| UC-004 | `POST /auth/reset-password` | AuthController | Public | Mot de passe changé, jeton consommé et sessions révoquées; Jeton expiré ou utilisé: 400, aucun changement |
| UC-005 | `GET /auth/me` | AuthController | C A R M | Profil personnel sans secret; Session invalide: 401 |
| UC-006 | `POST /auth/change-password` | AuthController | C A R M | Mot de passe changé, sessions révoquées; Ancien mot de passe incorrect: 400 |
| UC-007 | `POST /clients` | ClientController | C R M | Client créé; CIN déjà utilisée: 409; aucun doublon |
| UC-008 | `GET /clients` | ClientController | C A R M | Résultats filtrés et paginés; Client hors périmètre: absent des résultats |
| UC-009 | `PATCH /clients/{id}` | ClientController | C R M | Coordonnées mises à jour sans altérer snapshots; Version obsolète: 409 |
| UC-010 | `POST /simulations`, `GET /simulations`, `GET /simulations/{id}` | CreditSimulationController | C A R M | Calcul serveur et historique limités au créateur; entrée invalide/hors bornes: 400; ratio au-dessus du seuil configuré: non éligible |
| UC-011 | `POST /dossiers` | DossierController | C R M | Dossier A_COMPLETER avec checklist figée; Produit inactif: 409 |
| UC-012 | `GET /dossiers` | DossierController | C A R M | Liste filtrée par périmètre; Conseiller ne voit aucun dossier tiers |
| UC-013 | `GET /dossiers/{ref}` | DossierController | C A R M | Détail et actions autorisées; Dossier tiers conseiller: 403 |
| UC-014 | `PATCH /dossiers/{ref}` | DossierController | C R M | Données mises à jour, simulation précédente invalidée si nécessaire; EN_ANALYSE: 409 |
| UC-015 | `POST /dossiers/{ref}/pieces` | PieceController | C R M | Pièce privée déposée et checklist recalculée; Fichier >5 Mio: 413; signature fichier invalide: 400 |
| UC-016 | `DELETE /dossiers/{ref}/pieces/{id}` | PieceController | C R M | Pièce marquée retirée; Pièce d’un autre dossier: 404; dossier accepté: 409 |
| UC-017 | `GET /dossiers/{ref}/pieces/{id}/contenu` | PieceController | C A R M | Flux privé sans chemin disque exposé; Pièce tierce: 404 |
| UC-018 | `POST /dossiers/{ref}/soumettre` | DossierController | C R M | EN_ANALYSE et notification file analyse; Pièce manquante: 409, reste A_COMPLETER |
| UC-019 | `POST /dossiers/{ref}/annuler` | DossierController | C R M | ANNULE; EN_ANALYSE: 409 |
| UC-020 | `GET /analyses/a-traiter` | AnalyseController | A R M | Dossiers EN_ANALYSE non affectés; Conseiller: 403 |
| UC-021 | `POST /dossiers/{ref}/prendre-en-charge` | AnalyseController | A R M | EN_COURS, analyste affecté; Deux prises simultanées: une réussite, autre 409 |
| UC-022 | `POST /dossiers/{ref}/liberer` | AnalyseController | A R M | EN_ANALYSE, affectation retirée; Analyste non affecté: 403 |
| UC-023 | `PUT /dossiers/{ref}/analyse` | AnalyseController | A R M | Calcul financier et observations enregistrés; Analyse par utilisateur non affecté: 403 |
| UC-024 | `POST /dossiers/{ref}/analyse/terminer` | AnalyseController | A R M | Analyse figée, EN_ATTENTE_DECISION; Données manquantes: 409 |
| UC-025 | `POST /dossiers/{ref}/complements` | ComplementController | A R M | COMPLEMENT_REQUIS, analyse invalidée; Motif absent: 400 |
| UC-026 | `POST /dossiers/{ref}/complements/{id}/repondre` | ComplementController | C R M | Complément REPONDU, dossier reste COMPLEMENT_REQUIS; Complément clôturé: 409 |
| UC-027 | `POST /dossiers/{ref}/complements/{id}/cloturer` | ComplementController | A R M | CLOTURE; si tous clos retour EN_ANALYSE sans affectation; Complément EN_ATTENTE: 409 |
| UC-028 | `GET /dossiers/{ref}/habilitations` | DecisionController | C A R M | Autorise, rôle requis et motif retournés; Montant au-dessus du plafond: autorise=false |
| UC-029 | `POST /dossiers/{ref}/decisions/valider` | DecisionController | A R M | ACCEPTE, décision et conditions figées; Plafond dépassé: 403; analyse périmée: 409 |
| UC-030 | `POST /dossiers/{ref}/decisions/refuser` | DecisionController | A R M | REFUSE, décision historisée; Motif absent: 400 |
| UC-031 | `POST /dossiers/{ref}/decisions/ajourner` | DecisionController | A R M | AJOURNE; Motif absent: 400 |
| UC-032 | `POST /dossiers/{ref}/reprendre` | DecisionController | Non attribué avant arbitrage D-03 | Route de conception en attente; état et acteur de reprise non établis par le cahier |
| UC-033 | `POST /dossiers/{ref}/escalader` | DecisionController | A R M | Reste EN_ATTENTE_DECISION, rôle cible notifié; Aucun rôle supérieur habilité: 409 |
| UC-034 | `POST /dossiers/{ref}/contrat` | DocumentController | C R M | Contrat PDF versionné et empreinte enregistrée; Dossier non accepté: 409 |
| UC-035 | `POST /dossiers/{ref}/signatures/{signataire}/otp` | SignatureController | C R M | Challenge créé, 202 sans code dans réponse; Renvoi trop rapide: 429 |
| UC-036 | `POST /dossiers/{ref}/signatures/{signataire}/confirmer` | SignatureController | C R M Client | Signature unique; SIGNE si trois signatures valides; OTP erroné: 400 et compteur incrémenté; expiré: 400 |
| UC-037 | `POST /dossiers/{ref}/mise-en-place` | CreditController | C R M | Opération enregistrée; MIS_EN_PLACE seulement après confirmation; Signature manquante: 409; rejeu même clé: même opération |
| UC-038 | `GET /credits` | CreditController | C A R M | Liste des crédits et soldes; Crédit hors périmètre exclu |
| UC-039 | `GET /credits/{ref}/echeances` | CreditController | C A R M | Échéancier et montants restant dus; Crédit tiers conseiller: 403 |
| UC-040 | `POST /credits/{ref}/remboursements` | RemboursementController | R M | Paiement affecté; soldes recalculés atomiquement; Référence réutilisée avec contenu différent: 409 |
| UC-041 | `POST /credits/{ref}/cloturer` | CreditController | R M | Crédit SOLDE, dossier SOLDE; Solde restant >0: 409 |
| UC-042 | `JOB detection-impayes` | ImpayeController | Système | Alerte unique par épisode, niveau recalculé; Paiement intégral: aucune nouvelle alerte, régularisation si ouverte |
| UC-043 | `GET /impayes` | ImpayeController | C A R M | Liste et jours de retard; Alerte hors périmètre exclue |
| UC-044 | `POST /impayes/{id}/actions` | ImpayeController | C R M | Action historisée; PDF brouillon si mise en demeure; Alerte régularisée: 409 |
| UC-045 | `POST /recharges/simuler` | RechargeController | C A R M | Solde net calculé à partir des données serveur; Solde net négatif: 422, aucune demande |
| UC-046 | `GET /recharges`, `POST /recharges` | PostDisbursementController | R M | Consultation et demande de recharge en supervision; création EN_ATTENTE et nouveau dossier lié; demande ouverte déjà existante: 409 |
| UC-047 | `POST /recharges/{ref}/valider` | RechargeController | R M | VALIDEE, prête à mise en place dédiée; Solde ancien crédit modifié: 409, recalcul requis |
| UC-048 | `POST /recharges/{ref}/refuser` | RechargeController | R M | REFUSEE; Déjà validée: 409 |
| UC-049 | `POST /recharges/{ref}/executer` | RechargeController | R M | EXECUTEE, ancien crédit soldé et nouveau créé atomiquement; Échec simulation: rollback; pas de double financement |
| UC-050 | `POST /mainlevees` | MainleveeController | C R M | EN_ATTENTE; Crédit actif: 409 |
| UC-051 | `POST /mainlevees/{ref}/valider` | MainleveeController | R M | VALIDEE; Demande propre: 403 |
| UC-052 | `POST /mainlevees/{ref}/refuser` | MainleveeController | R M | REFUSEE; Motif absent: 400 |
| UC-053 | `POST /mainlevees/{ref}/delivrer` | MainleveeController | R M | DELIVREE et garantie LIBEREE; Génération PDF échoue: pas de DELIVREE |
| UC-054 | `POST /assurances` | AssuranceController | C R M | PROPOSEE avec prime calculée; Taux prime absent: 409 |
| UC-055 | `POST /assurances/{ref}/souscrire` | AssuranceController | C R M | SOUSCRITE; Consentement manquant: 409 |
| UC-056 | `POST /assurances/{ref}/activer` | AssuranceController | R M | ACTIVE, date effet enregistrée; Crédit absent: 409 |
| UC-057 | `POST /assurances/{ref}/resilier` | AssuranceController | R M | RESILIEE; PROPOSEE: 409 |
| UC-058 | `GET /notifications` | NotificationController | C A R M | Notifications du destinataire uniquement; Notification tierce exclue |
| UC-059 | `PATCH /notifications/{id}/lue` | NotificationController | C A R M | lue=true, opération idempotente; Notification tierce: 403 |
| UC-060 | `GET /dashboard` | DashboardController | C A R M | Agrégats calculés sur données accessibles; Conseiller: aucune donnée globale hors périmètre |
| UC-061 | `GET /rapports/export` | RapportController | C A R M | Fichier filtré et audit export; Filtre agence/périmètre non autorisé: 403 |
| UC-062 | `POST /admin/utilisateurs` | AdminController | M | Compte créé avec invitation sécurisée; Email existant: 409 |
| UC-063 | `PATCH /admin/utilisateurs/{id}` | AdminController | M | Compte actualisé; sessions révoquées si rôle/activation change; Désactivation dernier admin actif: 409 |
| UC-064 | `PUT /admin/roles/{role}/permissions` | AdminController | M | Matrice mise à jour et sessions impactées révoquées; Auto-élévation ou suppression garde-fou: 403 |
| UC-065 | `PUT /admin/types-credits/{id}` | AdminController | M | Nouvelle version de produit; Minimum > maximum: 400 |
| UC-066 | `PUT /admin/types-credits/{id}/pieces-requises` | AdminController | M | Référentiel versionné; Modification rétroactive checklist: interdite |
| UC-067 | `PUT /admin/habilitations/{role}` | AdminController | M | Seuil versionné et audité; Seuil négatif: 400 |
| UC-068 | `PUT /admin/parametres/{cle}` | AdminController | M | Paramètre versionné et audité; Clé secret ou valeur invalide: 400 |
| UC-069 | `GET /admin/audit` | AdminController | M | Journal filtré et paginé sans secrets; Non-admin: 403 |

## DTO à contractualiser avant code
LoginRequest(email,password) → AuthResponse(accessToken,expiresAt,user{id,nom,role}); reset(email) → 202; reset(token,newPassword). ClientRequest(cin,nom,prenom,telephone,email,adresse,profession). SimulationRequest(typeCreditId,montant,dureeMois,revenuMensuel,chargesMensuelles) → mensualite,coutTotal,coutInterets,tauxEndettement,eligible,motif. DossierCreateRequest(clientId,typeCreditId,montant,dureeMois,revenu,charges) → reference,statut,version,allowedActions. DossierDetail ajoute checklist, analyse courante, décision, signature et historique filtrés. PieceUpload multipart(exigenceId,fichier). AnalyseRequest(observations) avec calcul serveur. ComplementRequest(motif,exigenceIds), ReponseRequest(commentaire). DecisionValidationRequest(montantAccorde,dureeMois,tauxAnnuel,motif); refus/ajournement(motif). OTPRequest sans code pour émission; OTPConfirmRequest(challengeId,code), lien externe limité au challenge client. MiseEnPlaceResponse(operationId,statut,mode). PaiementRequest(referencePaiement,montant,datePaiement,affectations[{echeanceId,capital,interets}]). RechargeRequest(ancienCreditRef,nouveauFinancement,dureeMois); frais issus du référentiel. MainleveeRequest(garantieId). AssuranceRequest(dossierRef,type,consentementFichierId). Admin DTOs explicitement limités aux champs éditables, jamais passwordHash.

Le contrat reste au niveau conception : OpenAPI détaillé, schémas de réponses complets, endpoints de lecture complémentaires (historique, pièces, documents, états opérations, référentiels, administration) doivent être validés avant implémentation de chaque tranche. Pas de génération de client depuis ce document seul.

### Permissions individuelles (V013)

Les restrictions personnalisées sont un sous-ensemble des permissions héritées du rôle; l'API n'accepte que des retraits (`DENY`), jamais d'octroi individuel. La gestion d'un compte exige le rôle ADMINISTRATEUR et UC-063. Un changement de rôle efface les restrictions de l'ancien rôle dans la même transaction.

| Méthode / route | Accès | Corps / réponse | Règles |
|---|---|---|---|
| `GET /api/v1/admin/utilisateurs/{id}/permissions` | ADMINISTRATEUR + UC-063 | `UserPermissionsDto`: rôle, héritées, refusées, effectives, domaines et version | Droits effectifs calculés depuis l'état actuel |
| `PUT /api/v1/admin/utilisateurs/{id}/permissions` | ADMINISTRATEUR + UC-063 | `{ deniedPermissionCodes: string[], version: string }` → `UserPermissionsDto` | Version obligatoire; droit hors rôle ou permission protégée: 403; version obsolète: 409 |
| `DELETE /api/v1/admin/utilisateurs/{id}/permissions/{code}` | ADMINISTRATEUR + UC-063 | `If-Match: version` → `UserPermissionsDto` | Restaure un droit hérité; code non hérité: 403 |
| `DELETE /api/v1/admin/utilisateurs/{id}/permissions` | ADMINISTRATEUR + UC-063 | `If-Match: version` → `UserPermissionsDto` | Restaure toutes les permissions du rôle |

UC-064 et UC-069 ne peuvent pas être retirées à un administrateur. Pour le dernier administrateur actif, UC-062 et UC-063 sont aussi protégées. La création `POST /api/v1/admin/utilisateurs` accepte `deniedPermissionCodes`; Person, User, restrictions et audits de succès appartiennent à une transaction. Toute erreur runtime annule les écritures.

## PHASE 05.2 — Clients implémenté

Les routes `GET/POST /api/v1/clients`, `GET/PATCH /api/v1/clients/{id}` sont exposées par `ClientController`. Elles exigent respectivement UC-008, UC-007 et UC-009; les mutations appliquent également CSRF. La pagination accepte `page` et `size` (plafond 100), la recherche `q`; le détail et la mise à jour appliquent le périmètre serveur. Le contrat initial V002 a été enrichi par V014 : les champs de profil sont détaillés ci-dessous. POST retourne 201 et une Location; PATCH conserve `If-Match`/ROWVERSION. Erreurs: saisie invalide 400, CIN doublon 409 générique, fiche absente/hors périmètre 404 commun, version obsolète 409. Voir [phase05-clients.md](phase05-clients.md) pour les contrats détaillés.

Règle CIN client: `nationalId` est fourni manuellement par le conseiller, longueur 1 à 40 après validation requise; l'API ne génère jamais de CIN. Le service retire les espaces de bord, met en majuscules et vérifie l'unicité normalisée. La CIN n'est pas modifiable via UC-009. Aucun contrôle de format national plus précis n'est appliqué faute de spécification validée.

### V014 — contrat API Client enrichi

`POST /api/v1/clients` reçoit `nationalId`, `firstName`, `lastName`, `birthDate` (`YYYY-MM-DD`), `maritalStatus?` (`CELIBATAIRE|MARIE|DIVORCE|VEUF`), `dependentsCount?` (entier >= 0), `phone`, `email?`, `address`, `city`, `country`, `employmentStatus` (`SALARIE|FONCTIONNAIRE|INDEPENDANT|COMMERCANT|PROFESSION_LIBERALE|RETRAITE|SANS_EMPLOI|AUTRE`) et `profession?`. La profession détaillée est nécessaire sauf pour `RETRAITE` ou `SANS_EMPLOI`.

`PATCH /api/v1/clients/{id}` reçoit `phone`, `email?`, `address`, `city`, `country`, `maritalStatus?`, `dependentsCount?`, `employmentStatus`, `profession?`, `birthDate?`, avec `If-Match`. Le serveur rejette toute date future et toute modification d'une date déjà connue; une date peut être ajoutée uniquement lorsqu'une fiche historique n'en possède pas. Une telle complétion déclenche `CLIENT_BIRTH_DATE_COMPLETED`. Les réponses ClientDto peuvent contenir NULL sur tous les nouveaux champs lorsqu'il s'agit de données historiques incomplètes.

Pour PATCH, seuls le téléphone et l’adresse restent obligatoires. Les champs V014 peuvent être omis ou transmis à `null` afin de modifier les coordonnées d’une fiche historique sans inventer son profil; pour les champs nullable de profil (`maritalStatus`, `dependentsCount`, `city`, `country`, `employmentStatus`, `profession`), `null` conserve la valeur enregistrée. Une valeur fournie est validée puis enregistrée. L’email `null` conserve son comportement de suppression de l’adresse email. `birthDate` ne peut être fournie que si la date enregistrée est absente; une date déjà présente reste immuable. Le serveur conserve UC-009, le périmètre conseiller et le contrôle If-Match/ROWVERSION.

## PHASE 05 — Dossiers et dashboard conseiller

Les endpoints du module dossiers et leurs permissions, filtres, statuts, erreurs de concurrence et pièces jointes sont détaillés dans [phase05-dossiers-dashboard.md](phase05-dossiers-dashboard.md). Les mutations financières, documentaires et la soumission exigent `If-Match` basé sur `ROWVERSION`; le serveur applique le périmètre propriétaire et les permissions effectives. Les fichiers sont transmis par multipart, limités à 5 Mio, validés par signature et extension, stockés sous une clé opaque et téléchargés uniquement par une requête API authentifiée. Aucun chemin de stockage n'est exposé.

## Bloc 3 — Analyse et décision

| Méthode | Endpoint | Permission | Résultat |
|---|---|---|---|
| GET | `/api/v1/analyses/dashboard` | UC-060 | Indicateurs SQL par statut, file non affectée et dossiers affectés à l'utilisateur |
| GET | `/api/v1/analyses/a-traiter` | UC-020 | File `EN_ANALYSE` non affectée, paginée et recherchable |
| GET | `/api/v1/analyses/mes-dossiers` | UC-020 | Dossiers affectés (analyste) ou périmètre de supervision |
| POST | `/api/v1/analyses/dossiers/{reference}/prendre-en-charge` | UC-021 | Prise en charge avec `If-Match` |
| POST | `/api/v1/analyses/dossiers/{reference}/liberer` | UC-022 | Libération vers `EN_ANALYSE` avec `If-Match` |
| GET | `/api/v1/analyses/dossiers/{reference}` | UC-023 | Détail de l'instruction, checklist, analyses, compléments, décisions et historique |
| PUT | `/api/v1/analyses/dossiers/{reference}` | UC-023 | Nouvelle révision d'analyse serveur avec observations et `If-Match` |
| POST | `/api/v1/analyses/dossiers/{reference}/terminer` | UC-024 | Analyse terminée, état `EN_ATTENTE_DECISION` |
| POST | `/api/v1/analyses/dossiers/{reference}/complements` | UC-025 | Demande de complément liée aux exigences du dossier |
| POST | `/api/v1/dossiers/{reference}/complements/{id}/repondre` | UC-026 | Réponse conseiller, dans son périmètre dossier |
| POST | `/api/v1/analyses/dossiers/{reference}/complements/{id}/cloturer` | UC-027 | Clôture et remise en file après vérification |
| GET | `/api/v1/analyses/dossiers/{reference}/habilitations` | UC-028 | Habilitation active, plage MAD et niveau supérieur requis |
| GET | `/api/v1/analyses/dossiers/{reference}/decisions` | UC-028 | Historique des décisions |
| POST | `/api/v1/analyses/dossiers/{reference}/decisions/valider` | UC-029 | Validation si analyse éligible, montant/termes valides et autorisés |
| POST | `/api/v1/analyses/dossiers/{reference}/decisions/refuser` | UC-030 | Refus avec motif obligatoire |
| POST | `/api/v1/analyses/dossiers/{reference}/decisions/escalader` | UC-033 | Transmission vers le plus petit rôle supérieur actif couvrant le montant |

Les endpoints de mutation utilisent les permissions effectives à chaque requête, les transactions, le contrôle d'état et les jetons `If-Match`/ROWVERSION. Une analyse non éligible ne peut pas être validée. La décision de validation exige que son auteur soit différent du créateur du dossier. Les routes d'ajournement UC-031 et de reprise UC-032 sont absentes et leurs permissions inactives jusqu'à clôture de D-03.

Les notifications du workflow sont consultables via `GET /api/v1/notifications` (UC-058), paginées et filtrées par destinataire depuis la session JWT. `PATCH /api/v1/notifications/{id}/lue` (UC-059) est idempotent; une notification d'un autre destinataire retourne 403. La sidebar métier affiche les notifications réelles et leur état de lecture selon UC-058/059.
# Bloc 4 — Contrats, signatures et consultation des crédits

Les routes suivantes utilisent les tables déjà présentes en V005/V006. Les routes internes appliquent les permissions UC et le périmètre conseiller côté backend.

| Méthode | Route | Permission | Comportement |
|---|---|---|---|
| POST | `/api/v1/dossiers/{reference}/contrat` | UC-034 | Génère une nouvelle révision PDF à partir de la décision VALIDATION, stocke SHA-256 et renvoie `documentId`, `revision`, `sha256`, `generatedAt`. |
| GET | `/api/v1/dossiers/{reference}/contrat` | UC-034 | Télécharge le PDF courant dans le périmètre autorisé. |
| GET | `/api/v1/dossiers/{reference}/signatures` | UC-036 | Renvoie l'empreinte/révision courante et l'état des trois signataires. |
| POST | `/api/v1/dossiers/{reference}/signatures/{signer}/otp` | UC-035 | `{signer}` vaut `CLIENT`, `CONSEILLER` ou `RESPONSABLE`; réponse 202 avec `challengeId` et expiration. Aucun code n'est persisté en clair ni journalisé. |
| POST | `/api/v1/signatures/confirm` | UC-036 | Confirme un challenge Conseiller/Responsable avec `{challengeId, code}`. |
| POST | `/api/v1/signatures/client/confirm` | Challenge client | Confirmation limitée au challenge client avec UUID et code à usage unique; le CSRF demeure actif. |
| POST | `/api/v1/dossiers/{reference}/mise-en-place` | UC-037 | En-tête `Idempotency-Key`; exige l'état SIGNE et les trois signatures du contrat courant; retourne un crédit SIMULATION. |
| GET | `/api/v1/credits` | UC-038 | Liste les crédits du périmètre appelant. |
| GET | `/api/v1/credits/{reference}/echeances` | UC-039 | Renvoie l'échéancier du crédit accessible. |

Le PDF est une pièce de démonstration PFE sans valeur contractuelle bancaire et contient les conditions approuvées figées au dossier. Les versions et signatures précédentes sont conservées; chaque nouvelle révision est distincte.

Le challenge a une durée de 5 minutes, 5 tentatives maximum et un délai de renvoi de 60 secondes. L'OTP est haché par HMAC-SHA-256 avec séparation de domaine; seul le digest est stocké en base. En profils `dev` ou `test`, `CREDIT360_SIGNATURES_DEMO_MODE=true` et une requête loopback dirigent le code vers une boîte locale chiffrée à usage unique; la réponse ne contient que `challengeId`, `expiresAt` et `deliveryMode=LOCAL_OUTBOX`. L'utilisateur récupère le code avec `infrastructure/sqlserver/Get-Credit360DemoOtp.ps1`; aucun code ne passe par l'API ni les logs. Hors de ce mode, l'OTP est envoyé par courriel et le mode normal requiert un SMTP configuré.

La mise en place est uniquement locale et simulée (`execution_mode=SIMULATION`); aucune intégration bancaire n'est appelée. L'échéancier utilise le taux nominal annuel en pourcentage divisé par 1200, calcul `BigDecimal`, arrondi monétaire HALF_UP à 2 décimales et dates mensuelles à l'anniversaire de la date de mise en place. Ce calendrier constitue une convention technique de démonstration; toute politique bancaire de date ou de frais demeure hors périmètre et nécessite validation.

Le rôle affiché comme requis par `GET /dossiers/{reference}/habilitations` est calculé côté serveur uniquement avec les habilitations actives, `canValidate=true`, dont l'intervalle de validité contient l'instant courant (`effectiveFrom <= maintenant < effectiveTo`, ou sans fin). Le frontend affiche la réponse et ne calcule pas la hiérarchie.

## Contrats API du Bloc 5

Les endpoints post-octroi sont sous `/api/v1` et vérifient le rôle et l'UC côté serveur. `POST /credits/{reference}/remboursements` (UC-040) reçoit `paymentReference`, `amount` et `allocations[{installmentNumber,principalAmount,interestAmount}]`; le total des allocations doit égaler le montant et chaque montant reste dans le solde de l'échéance. `POST /credits/{reference}/cloturer` (UC-041) ne fonctionne que si les échéances et le capital sont intégralement réglés.

UC-042 est déclenché par le job configurable `credit360.post-disbursement.delinquency-cron`; il crée/actualise les niveaux 30/60/90 jours. `GET /impayes` (UC-043) est limité au périmètre conseiller lorsqu'applicable; `POST /impayes/{id}/actions` (UC-044) journalise les actions et ne permet une action que sur une alerte ouverte.

`POST /recharges/simuler` et `POST /recharges` (UC-045/046) utilisent `creditReference`, la nouvelle demande et les allocations explicites du règlement de l'ancien crédit. Les endpoints `/recharges/{reference}/valider`, `/refuser` et `/executer` (UC-047/048/049) appliquent l'habilitation, la séparation des acteurs et l'idempotence du déblocage existant. L'exécution règle l'ancien crédit et met en place le nouveau dans la même transaction.

Les formulaires sélectionnent les objets métier par les endpoints de consultation : `GET /recharges/credits` (crédits actifs du périmètre, UC-045), `GET /recharges/{creditReference}/echeances` (principal et intérêts restants, UC-045), et `GET /recharges/{creditReference}/dossiers-eligibles` (dossiers signés du même client qui ne sont pas déjà liés à une recharge, UC-045). Ces lectures servent à la simulation pour les quatre rôles; la liste des demandes (`GET /recharges`) et leur création relèvent d'UC-046, réservée à RESPONSABLE/ADMINISTRATEUR. Le serveur vérifie à nouveau les relations, permissions, montants et allocations lors de la simulation et de la demande; les sélecteurs ne remplacent pas ces contrôles.

Les endpoints `/mainlevees` et `/mainlevees/{reference}/...` (UC-050 à 053) n'opèrent que sur une garantie existante; aucune création de garantie n'est exposée dans ce bloc. `/assurances` et ses actions de souscription, activation et résiliation (UC-054 à 057) exigent consentement référencé. UC-070 est réservé à l'ADMINISTRATEUR disposant de la permission effective : `GET /admin/insurance-rates` consulte le catalogue; `PUT /admin/insurance-rates/{type}` crée un taux sans `If-Match` ou modifie un taux avec `If-Match`; `DELETE /admin/insurance-rates/{type}` exige également `If-Match`. Une suppression physique est autorisée si aucune ligne `credit_insurances` ne référence le taux, même si l'historique V019 existe; ces entrées append-only sont conservées après suppression du catalogue. Si une assurance référence le taux, l'API refuse la suppression et propose sa désactivation. Création, modification, désactivation, réactivation, refus de suppression pour usage et suppression effective sont audités. Le taux annuel est en pourcentage; prime mensuelle = capital × taux / 1200. Le catalogue commence vide et l'API n'a pas de taux implicite.

Les listes pour les formulaires sont `GET /mainlevees/credits`, `GET /credits/{reference}/garanties`, `GET /assurances/credits` et `GET /assurances/types`; elles renvoient les éléments visibles dans le périmètre de l'appelant. `POST /assurances/{reference}/consentement` (UC-055, multipart `file`) valide et stocke en privé un PDF/JPG/PNG de 5 Mio maximum, puis le rattache à la proposition par `credit_insurances.consent_file_id` comme type `CONSENTEMENT_ASSURANCE`. `GET /assurances/{reference}/documents` renvoie uniquement ce fichier, s'il est disponible et lié à cette proposition; les pièces du dossier (`submitted_documents`) ne sont jamais proposées comme consentement. La souscription vérifie de nouveau l'égalité entre le fichier demandé et le consentement lié, son état `READY`, le périmètre, la permission et l'état `PROPOSEE`. Le verrou sur la proposition et la transition conditionnelle empêchent une double souscription. Les valeurs de capital, taux et prime snapshots restent inchangées. Import et souscription sont audités. Aucun changement de schéma n'est requis: le champ FK dédié existant porte déjà cette association typée.

## Permissions de lecture du Bloc 5 et des contrats (V020)
`GET /api/v1/dossiers/{reference}/contrat` et `GET /api/v1/dossiers/{reference}/signatures` exigent UC-013 et sont accessibles aux quatre rôles dans leur périmètre. Générer un contrat (UC-034) reste réservé au CONSEILLER. Initier/confirmer une signature employé (UC-035/036) est limité au CONSEILLER ou au RESPONSABLE selon l'identité signataire; la mise en place (UC-037) est RESPONSABLE/ADMINISTRATEUR et ne remplace aucune signature.

UC-071 est le droit distinct de lecture des assurances (`GET /assurances` et options associées); il est accordé aux quatre rôles et ne donne aucun droit de mutation. UC-072 permet au CONSEILLER, RESPONSABLE et ADMINISTRATEUR de consulter un certificat de mainlevée déjà délivré; UC-053 reste l'acte de délivrance. Pour les recharges, les sélecteurs de dossiers éligibles sont des lectures UC-045 utilisables pour la simulation par les quatre rôles; la file des demandes et leur création (`GET/POST /recharges`, UC-046) restent réservées au RESPONSABLE et à l'ADMINISTRATEUR. Les opérations de création/modification commerciale de dossier sont réservées au CONSEILLER, même si une permission est exceptionnellement présente dans les autorités d'un autre rôle.

### API Garanties — choix PFE validés, V021

`POST /dossiers` accepte facultativement `guarantees: [{type, designation}]` pour créer les propositions dans la même transaction que le dossier (UC-073). Les types sont limités à HYPOTHEQUE et GAGE; `GET/PATCH /dossiers/{reference}/garanties` et `POST` sur cette ressource lisent, modifient ou ajoutent une proposition pendant la constitution. La modification emploie `If-Match`/ROWVERSION. Les pièces sont téléversées en privé via `POST /dossiers/{reference}/garanties/{id}/justificatifs?type=...` et téléchargées via `GET /dossiers/{reference}/garanties/justificatifs/{fileId}`; le serveur contrôle le rattachement au dossier et les catégories selon le rôle.

`POST .../{id}/evaluations` conserve une évaluation (valeur MAD, date, observations et justificatif EVALUATION obligatoire, déjà téléversé et disponible); les anciennes évaluations restent historisées. `POST .../{id}/exiger` relie la garantie à une décision de validation existante et au montant fixé par le décideur. Le serveur exige une habilitation financière active couvrant ce montant, la permission, le rôle et l'identité de l'auteur de la décision. `POST .../{id}/constitution` est réservé au RESPONSABLE avec UC-076 et une preuve CONSTITUTION déjà téléversée. La mise en place recontrôle dans sa transaction qu'aucune garantie exigée ne manque de confirmation puis rattache les garanties constituées au crédit une seule fois.

À la clôture, le serveur ouvre un suivi de mainlevée par garantie active; l'idempotence empêche les doublons et un suivi manuel ouvert est réutilisé. Décision et délivrance restent distinctes (UC-051/052/053); le demandeur ne peut pas décider sa propre demande. Après délivrance du certificat, `PUT /mainlevees/{reference}/radiation` enregistre la référence, la date et le justificatif de radiation externe (UC-078). Aucune inscription, radiation ou vérification juridique n'est exécutée par l'application.
