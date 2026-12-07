# PHASE 02 — MLD, MPD et dictionnaire SQL Server

L’extension additive V015, les champs de `credit_simulations`, le seuil et les snapshots du module UC-010 sont décrits dans [phase05-simulation.md](phase05-simulation.md). V003 reste inchangée.

## PHASE 05.2 — Utilisation initiale du modèle Client existant (avant V014)

UC-007/008/009 ont d'abord réutilisé `dbo.clients` de V002 sans migration supplémentaire; cet état initial a été enrichi ensuite par V014. Cette table représente les clients personnes physiques; `dbo.person` de V012 demeure l'identité professionnelle interne des comptes `users`. V002 fournit la CIN normalisée calculée persistée et unique, le créateur, les dates et `ROWVERSION`. Le périmètre conseiller repose sur `created_by_user_id` ou une demande liée créée par le conseiller, appliqué avant pagination. Les détails et contrats sont dans [phase05-clients.md](phase05-clients.md).

## Extension V012 — Person / User (phase 04)

La migration additive V012 ajoute `dbo.person` et `users.person_id BIGINT NOT NULL UNIQUE` (FK sans cascade). La cardinalité est 1 personne pour 1 compte et 1 compte pour 1 personne. Les identifiants `users.id`, les mots de passe hachés et les clés étrangères de sessions et d'audit sont conservés. Le modèle comporte désormais 39 tables applicatives et techniques, hors `flyway_schema_history`.

| Colonne | Type SQL Server | Règle |
|---|---|---|
| `person.id` | `BIGINT IDENTITY` | PK |
| `first_name`, `last_name` | `NVARCHAR(100) NULL` | Null uniquement pour comptes historiques incomplets; requis par l'API de création |
| `professional_registration` | `NVARCHAR(80) NULL` | Unique insensible à la casse par index filtré; null historique accepté |
| `professional_email` | `NVARCHAR(320) NOT NULL` | Identifiant de connexion, unique via colonne normalisée calculée |
| `professional_phone` | `NVARCHAR(40) NULL` | Facultatif |
| `professional_function` | `NVARCHAR(160) NULL` | Requis à la création, null historique accepté |
| `profile_photo_reference` | `NVARCHAR(500) NULL` | Référence seulement; téléchargement reporté |
| `legacy_display_name` | `NVARCHAR(200) NULL` | Nom d'affichage historique sans déduction de prénom ou de nom |
| `created_at`, `updated_at` | `DATETIMEOFFSET(7) NOT NULL` | Horodatages UTC |
| `row_version` | `ROWVERSION NOT NULL` | Généré par SQL Server, verrouillage optimiste Hibernate |
| `users.last_login_at`, `password_changed_at` | `DATETIMEOFFSET(7) NULL` | Aucune date historique inventée; écriture après succès |

`users.email` et `users.full_name` restent temporairement nécessaires aux contraintes V001. L'application lit l'identité depuis `person` et synchronise ces deux colonnes lors d'une modification administrative. Leur suppression nécessite une migration de nettoyage ultérieure après validation SQL et applicative; V001–V011 restent intacts.

## Décisions d'arbitrage intégrées

- L'utilisateur choisit pour les droits initiaux de l'analyste le profil limité de la section 4.2 du cahier; les habilitations plus larges de sa matrice 4.3 ne sont pas seedées. Les permissions restent configurables en administration, sans pouvoir contourner état, périmètre ni seuil serveur.
- L'utilisateur valide l'interdiction d'auto-validation financière. Le MPD la rend vérifiable via FK composite vers le créateur du dossier et CHECK créateur différent du décideur; le service doit également vérifier l'acteur connecté.
- Le cahier source ne définit pas EN_ATTENTE_DECISION/AJOURNE et ne précise pas qui reprend un ajournement. Ces états restent hors de la contrainte de statut; UC-032 est catalogué inactif et non attribué jusqu'à arbitrage D-03. L'administration ne doit pas activer UC-032 avant cet arbitrage.
- Les seuils initiaux du cahier sont en MAD : conseiller 0/non habilité, analyste 500 000, responsable 2 000 000, administrateur 999 999 999. Ils sont actifs, versionnés et modifiables par habilitation. Ces valeurs sont des limites de démonstration, pas des seuils de production.
- Les systèmes techniques historiques du cahier ne remplacent pas Java 21, Spring Boot, Angular, SQL Server, Flyway, Hibernate validate, Modular Monolith, ni l'exclusion de Docker/PostgreSQL/H2/Testcontainers.

## Analyse du modèle préliminaire

Le nombre proposé de 35 tables n'est pas imposé. La révision aboutit à 38 tables : séparation normalisée de rôles, permissions et attributions; exigences de dossiers figées; associations relationnelles des exigences de compléments et des remboursements; stockage de fichiers distinct des pièces; tables distinctes pour demande, contrat/crédit et opération de déblocage; historisation explicite des décisions et événements. Les tableaux de bord et rapports sont des lectures protégées des tables métier, sans table d'agrégats redondante.

Les valeurs de produits, pièces, taux, commissions/assurances et paramètres qui ne sont pas établies par le cahier ne sont pas seedées. Les seeds V001 et V009 se limitent aux quatre rôles, permissions et valeurs initiales explicitement documentées et arbitrées.

## MCD relationnel et cardinalités

Diagramme Mermaid complet : [uml/mcd-sqlserver.mmd](uml/mcd-sqlserver.mmd).

- Rôle 1—N utilisateurs; rôles N—N permissions par role_permissions.
- Utilisateur 1—N sessions, jetons de reset, simulations, clients créés, analyses, décisions et traces d'audit.
- Client 1—N demandes; produit 1—N documents requis et demandes.
- Demande 1—N exigences figées, simulations, pièces, analyses, compléments, décisions, événements, documents et challenges/signatures; une demande a 0—1 crédit et 0—1 opération de déblocage.
- Complément N—N exigences par complement_requirements. Remboursement N—N échéances par repayment_allocations, l'association portant le crédit pour imposer l'intégrité de rattachement.
- Crédit 1—N échéances, remboursements, garanties, assurances et recharges. Échéance 1—N alertes historiques; alerte 1—N actions. Garantie 1—N demandes de mainlevée historiques, une active au plus.
- Fichier 1—N références métier contrôlées; le binaire reste dans un stockage privé et non dans SQL Server.

## MLD — dictionnaire physique (schéma dbo)

Toutes les PK sont NOT NULL. Les FK utilisent NO ACTION; aucun ON DELETE CASCADE. Chaque mutation de données métier est faite sous transaction et validée par les contrôles applicatifs correspondants.

| Domaine / migration | Table | Clés, champs et règles physiques principales |
|---|---|---|
| Identité V001 | roles | PK role_code NVARCHAR(32), libellé, active BIT, created_at DATETIMEOFFSET(7) |
| Identité V001 | permissions | PK permission_code NVARCHAR(100), domain_code, description, active |
| Identité V001 | role_permissions | PK (role_code, permission_code), FK roles/permissions, granted_by_user_id nullable FK users |
| Identité V001 | users | PK BIGINT IDENTITY, email NVARCHAR(320), email normalisé calculé et UQ, full_name, password_hash NVARCHAR(255), role_code FK, active, dates, ROWVERSION |
| Identité V001 | sessions | PK UNIQUEIDENTIFIER, user_id FK, token_digest BINARY(32) UQ, dates expiration/révocation; index user/expiration |
| Identité V001 | password_reset_tokens | PK UNIQUEIDENTIFIER, user_id FK, token_digest BINARY(32) UQ, dates expiration/consommation |
| Identité V001 | financial_authorizations | PK BIGINT IDENTITY, rôle FK, min/max DECIMAL(19,2), currency_code MAD, can_validate, validité, acteur FK, raison, ROWVERSION; index unique filtré une active/rôle |
| Identité V001 | system_parameters | PK parameter_key NVARCHAR(150), type, value_text NVARCHAR(MAX), version, acteur/date, ROWVERSION; aucune valeur de secret |
| Identité V001 | audit_logs | PK BIGINT IDENTITY, acteur nullable FK, action/entité/référence, details_json, instant UTC, correlation UUID; index date et entité |
| Référentiel V002 | clients | PK BIGINT IDENTITY, national_id normalisé UQ, nom/prénom/téléphone/adresse/profession, créateur FK, dates, ROWVERSION |
| Référentiel V002 | credit_products | PK product_code NVARCHAR(50), family, annual_rate DECIMAL(9,6), min/max DECIMAL(19,2), min/max durée INT, active/version/ROWVERSION; CHECK bornes. `annual_rate` est un pourcentage nominal annuel (4.500000 = 4,50 %); taux mensuel décimal de simulation = annual_rate / 1200. |
| Référentiel V002 | required_documents | PK BIGINT IDENTITY, product_code FK, label, required BIT, ordre, active/version; index produit/état/ordre. Le seed démo ajoute 16 exigences par migration de profil V011, sans remplacer ou réactiver les lignes configurées. |
| Dossier V003 | credit_applications | PK BIGINT IDENTITY, référence UQ, client/produit/créateur/analyste FK, montants/revenus DECIMAL(19,2), durée, état contrôlé, snapshot produit relationnel (libellé/famille/taux/bornes/version), dates, ROWVERSION; index créateur/état, analyste/état, client/date |
| Dossier V003 | application_requirements | PK BIGINT IDENTITY, application et required_document FK, snapshots label/required; UQ dossier/document et UQ (id,dossier) |
| Dossier V003 | credit_simulations | PK BIGINT IDENTITY, dossier nullable, utilisateur/produit FK, entrées/calculs DECIMAL, éligible/motif/date; index dossier et utilisateur par date |
| Simulation UC-010 V015 | credit_simulations | Ajoute `client_id BIGINT NULL` FK `clients` sans cascade et `product_label_snapshot NVARCHAR(150) NULL`; les lignes antérieures restent NULL. Index filtré client/date. Le taux appliqué est déjà snapshoté en V003. `MAX_DEBT_RATIO_PERCENT` est inséré dans system_parameters seulement si la clé n’existe pas; valeur initiale PFE 45, sans écraser une configuration. |
| Dossier V003 | stored_files | PK UUID, storage_key UQ, nom/MIME, taille, SHA-256 BINARY(32), scan_status contrôlé, date; pas de chemin contrôlé par client |
| Dossier V003 | submitted_documents | PK BIGINT IDENTITY, dossier/exigence composite/fichier/déposant FK, upload/retrait; index dossier/date et UQ filtrée pièce active/exigence |
| Instruction V004 | application_analyses | PK BIGINT IDENTITY, dossier/analyste FK, révision UQ par dossier, ratio DECIMAL(12,6), mensualité/capacité DECIMAL, éligibilité, observations, fin/date |
| Instruction V004 | application_complements | PK BIGINT IDENTITY, dossier/demandeur FK, motif/réponse, état contrôlé, dates, ROWVERSION; index dossier/état/date |
| Instruction V004 | complement_requirements | PK (complement_id, requirement_id), deux FK; relation N—N normalisée |
| Instruction V004 | application_decisions | PK BIGINT IDENTITY, dossier/créateur FK composite, analyse/dossier FK composite, décideur, type, motif, conditions DECIMAL, snapshot plafond MAD, date; CHECK séparation créateur/décideur; UQ filtrée validation finale |
| Workflow V004 | application_status_history | PK BIGINT IDENTITY, dossier/acteur nullable FK, ancien/nouvel état, action, commentaire, UTC; index dossier/date; append-only |
| Signature V005 | application_documents | PK BIGINT IDENTITY, dossier/fichier FK, type, révision, hash BINARY(32), date; UQ dossier/type/révision |
| Signature V005 | signature_challenges | PK UUID, document FK, type signataire, identité user XOR client FK, digest OTP BINARY(32), expiration, tentatives, consommation; index document/type/expiration |
| Signature V005 | digital_signatures | PK BIGINT IDENTITY, document/challenge composite/identité FK, signataire, date, hash document; UQ challenge et document/type |
| Déblocage V005 | disbursement_operations | PK UUID, dossier FK UQ, clé idempotence UQ, hash requête, état, mode, référence externe, dates |
| Crédit V006 | credits | PK BIGINT IDENTITY, référence UQ, dossier FK UQ, principal/solde/taux/mensualité DECIMAL, durée, MAD, date, état contrôlé, ROWVERSION; CHECK solde |
| Crédit V006 | installments | PK BIGINT IDENTITY, crédit FK, numéro/date, principal/intérêt DECIMAL, état; UQ crédit/numéro; index date/état |
| Remboursement V006 | repayments | PK BIGINT IDENTITY, crédit/acteur FK, référence UQ, montant DECIMAL >0, date, mode; mouvement immuable |
| Remboursement V006 | repayment_allocations | PK BIGINT IDENTITY, remboursement, échéance/crédit composite FK, principal/intérêt DECIMAL >=0; UQ remboursement/échéance |
| Post-octroi V007 | collaterals | PK BIGINT IDENTITY, crédit FK, type, description, état; index crédit/état |
| Post-octroi V007 | delinquency_alerts | PK BIGINT IDENTITY, échéance FK, ouverture, jours de retard, niveau/état, régularisation, ROWVERSION; index unique filtré alerte ouverte/échéance |
| Post-octroi V007 | collection_actions | PK BIGINT IDENTITY, alerte/acteur/fichier nullable FK, type, motif, date; index alerte/date; append-only |
| Post-octroi V007 | top_up_requests | PK BIGINT IDENTITY, référence UQ, ancien crédit/nouveau dossier UQ/demandeur/décideur FK, snapshots MAD DECIMAL, état, dates, ROWVERSION; UQ filtrée demande ouverte/crédit |
| Post-octroi V007 | release_requests | PK BIGINT IDENTITY, référence UQ, garantie/demandeur/décideur/fichier FK, état/motif/dates, ROWVERSION; UQ filtrée demande active/garantie |
| Post-octroi V007 | credit_insurances | PK BIGINT IDENTITY, référence UQ, dossier/crédit/fichier consentement FK, type, capitaux/primes DECIMAL, taux, état/dates; index dossier/crédit |

`credit_insurances.consent_file_id` est la relation typée du document `CONSENTEMENT_ASSURANCE` pour la proposition correspondante. Les documents d'octroi dans `submitted_documents` restent séparés et ne peuvent pas satisfaire le consentement. L'import utilise `stored_files` et lie le fichier à cette FK; cette conception réutilise le schéma V007, sans migration corrective.
| Communication V008 | notifications | PK BIGINT IDENTITY, destinataire/dossier nullable FK, titre/message/type, read_at/created_at; index destinataire/non lue/date |
| Communication V008 | outbox_messages | PK UUID, type, payload JSON sans secret, état, tentatives, prochain essai, corrélation/date; index file d'attente |

## MPD, versions et stratégie Flyway

V001 crée les tables d'identité, sécurité, administration, audit, rôles et habilitations. V002 crée clients et référentiels. V003 crée simulations, demandes, exigences et pièces. V004 crée analyse, compléments, décisions et workflow. V005 crée documents/signatures/déblocage. V006 crée crédits, échéances et remboursements. V007 couvre garanties, impayés, recharges, mainlevées et assurances. V008 ajoute notifications/outbox. V009 est une migration de données de référence séparée : rôles, seuils MAD, catalogue et matrice de permissions. Le seed n'insère aucun utilisateur ni secret. Aucune migration déjà appliquée n'a été modifiée; aucune migration n'a été exécutée en PHASE 02 lors de cette session.

SQL Server uniquement : BIGINT IDENTITY, UNIQUEIDENTIFIER, NVARCHAR, DECIMAL(19,2), DECIMAL(9,6), DATE, DATETIMEOFFSET(7), BIT, BINARY(32), ROWVERSION. Aucun FLOAT, JSONB, TIMESTAMPTZ, BOOLEAN, ni type PostgreSQL. Index FK/composites et parcours utilisés par UC inclus dans les migrations. Les tests portent les invariants multiligne, les montants et les rejouabilités qui ne se prêtent pas à CHECK.

## Historisation, suppressions et concurrence

- Pas de cascade et pas de suppression physique des données métier. Utilisateurs/référentiels sont désactivés; décisions, états, paiements, allocations, recouvrement et audit sont conservés. La rétention/anonymisation réglementaire reste à définir.
- Les snapshots de produit et d'exigences protègent l'historique d'un dossier contre l'évolution du référentiel. Analyses, décisions et événements sont insérés en nouvelles lignes.
- ROWVERSION sur les agrégats mutables prévient les mises à jour perdues; transactions verrouillées couvrent transitions et affectations; clés uniques/filtrées couvrent doublons et idempotence.
- L'application valide les sommes d'affectations, le solde, les trois signatures courantes, leur identité et cohérence d'état. Ces règles nécessitent des tests transactionnels SQL Server.
- Le compte runtime ne doit ni altérer l'audit ni écrire dans l'historique Flyway. Le template de droits existant accorde du DML large sur dbo; le script 03-protect-audit-and-flyway-history.sql.template ajoute des DENY ciblés. Les droits effectifs n'ont pas pu être consultés depuis cette session; revue SQL Server requise avant application.

## Couverture et état d'exécution

Les noms/relations sont reliés aux UC, RG et T via docs/03-use-cases.md, docs/02-acteurs-permissions.md, docs/05-api.md, docs/bdd/ et docs/traceabilite.csv. SchemaMigrationIntegrationTest couvre profil, migration/validation, 38 tables, FKs/CHECKs, rôles/permissions/seuils MAD et rejet d'une plage invalide. Cette session ne dispose pas des variables CREDIT360_TEST_* et ne peut donc ni vérifier l'état préalable de credit360_test ni exécuter les migrations/tests d'intégration. credit360_db n'est pas la cible des tests et aucune migration de développement n'est exécutée.

## V013 — restrictions individuelles de permissions (RBAC)

La décision validée est un RBAC strict : les droits effectifs d'un utilisateur sont les permissions actives de son rôle, moins ses restrictions individuelles. Une restriction ne peut jamais ajouter un droit qui ne figure pas dans le rôle. La migration V013 crée `dbo.user_permissions`; elle ne modifie pas le catalogue, les matrices de rôles ou les migrations antérieures.

| Colonne | Type SQL Server | Règle |
|---|---|---|
| `id` | `BIGINT IDENTITY` | PK |
| `user_id` | `BIGINT NOT NULL` | FK `users(id)`, compte concerné |
| `permission_code` | `NVARCHAR(100) NOT NULL` | FK `permissions(permission_code)` |
| `effect` | `NVARCHAR(8) NOT NULL` | Valeur par défaut `DENY`; CHECK n'autorise que `DENY` |
| `created_by` | `BIGINT NOT NULL` | FK `users(id)`, acteur administratif |
| `created_at`, `updated_at` | `DATETIMEOFFSET(7)` | UTC |
| `row_version` | `ROWVERSION` | Généré par SQL Server; mapping Hibernate ROWVERSION |

La contrainte UNIQUE `(user_id, permission_code)` empêche les doublons; les trois FK interdisent les restrictions orphelines. Le chemin de lecture par `user_id` est déjà couvert par l'index UNIQUE dont la première clé est `user_id`; `IX_user_permissions_user` est donc redondant fonctionnellement et ajoute un coût d'écriture. Il est conservé dans la migration existante tant que l'état d'application n'est pas vérifié sur SQL Server; ne pas modifier V013 déjà appliquée. Les restrictions sont retirées par restauration explicite ou changement de rôle, avec audit.

V013 n'accorde aucun privilège SQL. Le compte runtime utilise les droits DML du schéma `dbo` pour les opérations applicatives et les restrictions, tandis que le migrateur conserve CREATE/ALTER/REFERENCES pour les migrations. La migration ne donne pas de droits DDL au runtime. Les DENY du script de protection `audit_logs` et `flyway_schema_history` restent prioritaires sur les GRANT de schéma, sous réserve des privilèges fixes SQL Server (`sysadmin`/`db_owner`) à vérifier avec les identifiants réels. Les droits effectifs n'ont pas pu être vérifiés depuis cet environnement.

La création est atomique : `AdminService.createUser` est la frontière transactionnelle publique appelée par le contrôleur via le proxy Spring. Elle englobe Person, User, restrictions et audit de succès. `saveAndFlush` envoie les instructions SQL mais ne valide pas la transaction. `UserPermissionService.applyForNewUser` et `AuditService.recordAdministrative` utilisent la propagation `REQUIRED`; les exceptions runtime (dont `AdminException`) provoquent le rollback Spring par défaut. Aucune restriction ne passe par `REQUIRES_NEW`. Un changement de rôle efface les restrictions antérieures dans la transaction de mise à jour et révoque les sessions.

Le diagramme relationnel étendu est dans [uml/mcd-sqlserver.mmd](uml/mcd-sqlserver.mmd) : utilisateur cible et créateur vers `USER_PERMISSIONS`, permission vers `USER_PERMISSIONS`.

## Extension V014 — enrichissement du client (PHASE 05.2.1)

La migration additive V014 conserve les identifiants, les valeurs existantes et les relations de `dbo.clients`. Elle ajoute `birth_date DATE NULL`, `marital_status NVARCHAR(30) NULL`, `dependents_count INT NULL`, `city NVARCHAR(100) NULL`, `country NVARCHAR(100) NULL` et `employment_status NVARCHAR(40) NULL`. Les valeurs restent NULL pour les fiches historiques; la migration n'infère aucune donnée. `profession` passe de NOT NULL à NULL pour représenter réellement les clients retraités ou sans emploi sans profession détaillée. Les contraintes CHECK limitent les codes familiaux et professionnels et interdisent un nombre de personnes à charge négatif. Les dates futures sont rejetées par la validation serveur.

Codes familiaux: `CELIBATAIRE`, `MARIE`, `DIVORCE`, `VEUF`. Codes professionnels: `SALARIE`, `FONCTIONNAIRE`, `INDEPENDANT`, `COMMERCANT`, `PROFESSION_LIBERALE`, `RETRAITE`, `SANS_EMPLOI`, `AUTRE`. La création exige CIN manuelle, nom, prénom, date passée ou du jour, téléphone, adresse, ville, pays, situation professionnelle et une profession détaillée sauf pour `RETRAITE`/`SANS_EMPLOI`. La situation familiale et les personnes à charge sont facultatives. À la saisie d'une profession non applicable, elle est stockée NULL; aucun libellé artificiel n'est utilisé.

UC-009 autorise les coordonnées, ville/pays, situation familiale/professionnelle, dépendants et profession détaillée. CIN, prénom, nom et date de naissance existante restent immuables. Une fiche historique dont `birth_date` est NULL peut être complétée via PATCH sous UC-009 et If-Match; l'action est enregistrée sous `CLIENT_BIRTH_DATE_COMPLETED`, sans inclure la date dans le détail d'audit. Tous les champs financiers et éléments de contrat restent hors de `clients`.

## Analyse et décision — V016

V016 étend `CK_credit_applications_status` pour inclure `EN_ATTENTE_DECISION`, requis par l'achèvement de l'analyse. `AJOURNE` demeure absent. La migration rend UC-031 et UC-032 inactifs; aucune table n'est ajoutée. Les tables V004 réutilisées et les cardinalités dossier–analyses, dossier–compléments et dossier–décisions sont inchangées. Les mutations d'instruction reposent sur la ROWVERSION de `credit_applications`; les demandes de complément conservent leur ROWVERSION propre.
# Bloc 4 — Documents contractuels et échéancier

V005/V006 suffisent au flux : `application_documents` conserve chaque révision CONTRAT liée à `stored_files`, son SHA-256 et sa révision; `signature_challenges` garde uniquement le HMAC du code, son expiration, son compteur et sa consommation; `digital_signatures` lie chaque signature au challenge, à l'identité et à l'empreinte du document; `disbursement_operations` fournit l'idempotence; `credits` et `installments` enregistrent l'opération simulée et l'échéancier.

V017 ajoute des triggers SQL Server append-only sur `application_documents`, `digital_signatures` et `stored_files`: les corrections passent par une nouvelle révision/document, aucune modification ou suppression d'une pièce contractuelle, d'une signature ou des métadonnées de fichier n'est admise. V001–V016 restent inchangées. L'application conserve également les lignes précédentes lors de la génération d'une nouvelle version.

## Bloc 5 — migrations V018/V019

V018 ajoute `credit_insurance_rate_catalog`, sans ligne initiale: aucun taux n'est fourni par les références et l'administrateur doit configurer chaque type avant proposition d'assurance. Elle ajoute `top_up_settlement_allocations`, dont les clés étrangères composites garantissent que chaque allocation appartient à la fois à la recharge et à une échéance de l'ancien crédit. Les allocations explicites portent principal et intérêts; aucune règle FIFO n'est appliquée.

V019 ajoute `credit_insurance_rate_history` et des triggers SQL Server append-only. Chaque insertion/modification du catalogue produit une photographie du taux, de son état, de l'acteur, de l'horodatage et du ROWVERSION source; l'historique refuse UPDATE/DELETE. Le taux est un pourcentage annuel (`DECIMAL(9,6)`); la prime mensuelle de démonstration est `capital_assuré × taux / 1200`, arrondie à 2 décimales HALF_UP par le service. Cette convention ne constitue pas une tarification bancaire officielle. Les migrations V018/V019 n'ont pas été appliquées par l'agent.

Les opérations UC-040/041 s'appuient sur `repayments`, `repayment_allocations`, `installments` et `credits` existants; une transaction vérifie les bornes d'affectation et le solde. La clôture n'est permise qu'après règlement de toutes les échéances, capital nul et absence d'opération bloquante. UC-042 est une détection périodique idempotente; UC-043/044 réutilisent alertes/actions existantes. UC-050 à 053 réutilisent `collaterals`/`release_requests`; le schéma n'a pas de flux de création de garanties, donc le Bloc 5 ne génère pas de garantie. UC-054 à 057 réutilisent `credit_insurances` et les fichiers de consentement.

Le rôle affiché comme requis pour une validation financière est déterminé par `DossierService.escalationRole` à partir des habilitations `active`, `can_validate` et actuellement comprises dans `[effective_from, effective_to)`, de leurs bornes MAD et du plus petit plafond supérieur couvrant le montant demandé. L'écran affiche cette réponse API et la plage de l'habilitation effective du rôle courant; aucune matrice financière n'est codée dans Angular.

## V020 — matrice de responsabilités et permissions de lecture
La migration additive V020 introduit UC-071 (consultation des assurances) et UC-072 (consultation/téléchargement d'un certificat de mainlevée), uniques dans la clé primaire du catalogue. Elle synchronise les grants de rôles avec la matrice validée: CONSEILLER seul pour les mutations commerciales de dossier; retrait à RESPONSABLE des mutations client; aucune génération de contrat/signature Administrateur; demandes de recharge réservées à RESPONSABLE/ADMINISTRATEUR. Elle ne modifie ni données métier, ni restrictions utilisateur `DENY`, ni habilitations financières. À valider avec Flyway exclusivement sur `credit360_test`; V020 n'a pas été appliquée par cette session.

## V021 — garanties proposées et suivi de radiation externe

La migration additive V021 crée `application_guarantees` (proposition attachée à un dossier), `guarantee_assessments` (évaluations append-only), `guarantee_documents` (justificatifs privés typés), `decision_required_guarantees` (garantie et montant MAD décidés), `guarantee_constitutions` (confirmation documentaire par RESPONSABLE) et `guarantee_history` (journal métier). Les relations sont protégées par clés étrangères; les montants utilisent `DECIMAL(19,2)`, la monnaie `CHAR(3)` fixée à MAD, les dates `DATE`, les instants `DATETIMEOFFSET(7)` et la concurrence `ROWVERSION`.

V021 étend `collaterals` avec des colonnes nullables afin de préserver les crédits et garanties antérieurs : origine dossier, valeur estimée, montant garanti, référence/date d'inscription et justificatif de constitution. Une clé étrangère relie l'origine à `application_guarantees`; un index filtré unique empêche un rattachement en double. Les colonnes historiques restent nullables et aucune donnée n'est devinée. V021 étend également `release_requests` avec l'origine MANUELLE/CLOTURE_SYSTEME et le suivi de radiation (état, référence, date, justificatif). Aucun produit n'est rendu obligatoire et aucune radiation juridique n'est effectuée.

Les lots `GO` après les `ALTER TABLE ... ADD` isolent les nouvelles colonnes avant les contraintes et index qui les référencent. Choix PFE validés : HYPOTHEQUE et GAGE sont les seuls types; l'évaluation conserve valeur/date/observations et le justificatif d'évaluation; l'exigence conserve le montant défini par le décideur habilité; la constitution conserve la preuve, la référence/date et l'identité du RESPONSABLE. La clôture ouvre un suivi idempotent par garantie active; une demande manuelle ouverte est réutilisée et son demandeur ne peut pas la valider lui-même. La radiation reste un suivi documentaire externe.