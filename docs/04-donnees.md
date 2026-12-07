# Conception logique préliminaire des données — remplacée par le MPD PHASE 02

Pour le dictionnaire et la convention de calcul/persistance réellement retenus pour UC-010, consulter [phase05-simulation.md](phase05-simulation.md); ses champs physiques sont ajoutés par V015 sans modifier V001–V014.

## Dictionnaire Person / User — V012

`person` est la source de l'identité professionnelle. `users` reste la source du compte, du mot de passe haché, du rôle, de l'état et des sessions. `users.person_id` est obligatoire, unique et référence `person.id`; aucune clé étrangère métier vers `users.id` ne change. Pour les comptes antérieurs à V012, seuls l'email et le nom d'affichage connus sont copiés; prénom, nom, matricule et fonction demeurent NULL tant qu'ils ne sont pas renseignés. Voir le dictionnaire typé dans `04-modele-physique.md`. `last_login_at` et `password_changed_at` restent NULL pour les opérations historiques inconnues.

## Décision sur le référentiel de démonstration

`credit_products.annual_rate` est un pourcentage nominal annuel en `DECIMAL(9,6)`; `4.500000` vaut `4,50 %`. Les futures simulations convertiront en taux mensuel décimal avec `annual_rate / 1200`. Les montants et taux sont manipulés en `BigDecimal` côté Java. Les valeurs `DEMO_*` du seed V011 et leurs pièces sont des données PFE approuvées, non des conditions officielles. V011 est disponible uniquement aux profils dev/test via `db/demo-migration`.

Microsoft SQL Server cible. MCD dans uml/mcd.mmd. Le modèle sépare Client (identité), Dossier (demande) et Credit (contrat mis en place). Les snapshots sont des duplications intentionnelles pour historique, jamais une deuxième identité maîtresse. La PHASE 01 ne crée aucune table métier.

Le dictionnaire qui suit est la proposition initiale. Pour le modèle physique final, les migrations exécutables, le dictionnaire révisé, les arbitrages et le MCD relationnel SQL Server, consulter [04-modele-physique.md](04-modele-physique.md) et [uml/mcd-sqlserver.mmd](uml/mcd-sqlserver.mmd). Le MPD révisé prévaut sur ce brouillon pour les noms physiques et les types SQL; il ne modifie pas les règles métier.

Convention logique : PK clé primaire; FK clé étrangère vers id sauf indication; UQ unique. Champs NOT NULL sauf nullable explicitement indiqué; les champs conditionnels doivent être nullable avec CHECK conditionnel. Dates techniques UTC, dates métier calendrier local. Indexer toutes FK, dossiers(cree_par_id,statut), dossiers(analyste_affecte_id,statut), echeances(date_echeance,statut), audit(date_action). Suppression sans cascade pour données métier, archivage plutôt que suppression. Les contraintes interlignes (soldes, affectations, état) doivent être testées sous transaction SQL Server.

## Mapping physique SQL Server — convention de conception

Le dictionnaire ci-dessous reste logique et ne constitue pas un DDL. À la conception physique, appliquer les correspondances suivantes et documenter toute exception : `bigint` → `BIGINT` (identifiants générés : `IDENTITY`), `int` → `INT`, booléen → `BIT`, UUID → `UNIQUEIDENTIFIER`, texte Unicode → `NVARCHAR(n)`/`NVARCHAR(MAX)`, chaîne non Unicode seulement si justifiée → `VARCHAR(n)`, montant → `DECIMAL(19,2)`, taux → `DECIMAL(p,s)`, date → `DATE`, instant UTC → `DATETIMEOFFSET(7)`, données JSON → `NVARCHAR(MAX)` avec validation `ISJSON` lorsque la version SQL Server retenue le permet. Les colonnes calculées et les filtres d’index uniques devront respecter les capacités de la version SQL Server installée.

Les mots `jsonb`, `timestamptz`, `numeric` et `RESTRICT` du tableau décrivent les types logiques initiaux et ne sont pas des types SQL Server à recopier. SQL Server applique par défaut `NO ACTION` aux clés étrangères ; aucune cascade de suppression métier n’est attendue. Les détails exacts (collation, précision, index filtrés, tailles, contraintes et stratégie d’identité) seront arrêtés dans la conception physique de la phase suivante.

Le dictionnaire constitue un MPD logique préliminaire, pas une migration SQL exécutable. Les longueurs, politique de rétention, champs conditionnels, contraintes détaillées et migrations Flyway SQL Server seront finalisés après validation. Les tables et colonnes proposées ne sont pas un inventaire de V1.

| Table | Colonnes / types / clés | Contraintes spécifiques |
|---|---|---|
| utilisateurs | id bigint PK; email varchar UQ; nom varchar; password_hash varchar; role varchar; actif bool; version bigint; date_creation timestamptz | role contrôlé, email normalisé unique |
| sessions | id uuid PK; utilisateur_id FK utilisateurs; token_digest varchar UQ; expires_at timestamptz; revoked_at timestamptz nullable | aucun JWT brut stocké |
| password_reset_tokens | id uuid PK; utilisateur_id FK utilisateurs; token_digest varchar UQ; expires_at timestamptz; consumed_at timestamptz nullable | usage unique, invalidation anciens jetons |
| roles_permissions | role varchar; permission varchar; PK(role,permission) | permissions du catalogue uniquement |
| seuils_habilitations | id bigint PK; role varchar; plafond numeric(19,2); actif bool; version bigint | un seuil actif par rôle, plafond >=0 |
| parametres_systeme | cle varchar PK; valeur jsonb; version bigint | liste blanche et validation typée |
| journaux_audit | id bigint PK; acteur_id FK utilisateurs nullable; action varchar; entite varchar; reference varchar; details jsonb; date_action timestamptz; correlation_id uuid | append-only, détails filtrés |
| clients (SQL Server V002) | id BIGINT IDENTITY PK; national_id NVARCHAR(40); national_id_normalized calculée UPPER/LTRIM/RTRIM UQ; last_name/first_name NVARCHAR(120); phone NVARCHAR(40); email NVARCHAR(320) NULL; address NVARCHAR(1000); profession NVARCHAR(160); created_by_user_id FK users; created_at/updated_at DATETIMEOFFSET(7); row_version ROWVERSION | Client personne physique; CIN normalisée; accès conseiller borné côté serveur; identité non modifiable |
| types_credits | id varchar PK; libelle varchar; taux numeric(9,6); montant_min numeric(19,2); montant_max numeric(19,2); duree_min int; duree_max int; actif bool; version bigint | min <= max, durée positive |
| pieces_requises | id bigint PK; type_credit_id FK types_credits; libelle varchar; obligatoire bool; ordre int; actif bool; version bigint | référentiel versionné |
| dossiers | id bigint PK; reference varchar UQ; client_id FK clients; type_credit_id FK types_credits; cree_par_id FK utilisateurs; analyste_affecte_id FK utilisateurs nullable; montant_demande numeric(19,2); duree_mois int; revenu numeric(19,2); charges numeric(19,2); statut varchar; snapshot_produit jsonb; version bigint; date_creation timestamptz; date_maj timestamptz | montant/durée/revenu >0, charges >=0 |
| dossier_exigences | id bigint PK; dossier_id FK dossiers; piece_requise_id FK pieces_requises; libelle varchar; obligatoire bool | UQ(dossier_id,piece_requise_id); snapshot |
| simulations | id bigint PK; dossier_id FK dossiers nullable; utilisateur_id FK utilisateurs; type_credit_id FK types_credits; montant numeric(19,2); duree_mois int; taux numeric(9,6); revenu numeric(19,2); charges numeric(19,2); mensualite numeric(19,2); endettement numeric(12,6); cout_total numeric(19,2); eligible bool; date_creation timestamptz | immuable, propriétaire si simulation libre |
| fichiers | id uuid PK; storage_key varchar UQ; nom_original varchar; mime varchar; taille bigint; sha256 varchar; statut varchar; date_creation timestamptz | stockage privé, statut READY requis |
| pieces_deposees | id bigint PK; dossier_id FK dossiers; exigence_id FK dossier_exigences; fichier_id FK fichiers; depose_par_id FK utilisateurs; retire_at timestamptz nullable | FK composite garantit même dossier; une pièce active par exigence |
| analyses_dossiers | id bigint PK; dossier_id FK dossiers; analyste_id FK utilisateurs; revision int; taux_endettement numeric(12,6); mensualite numeric(19,2); capacite numeric(19,2); eligible bool; observations text; termine bool; date_analyse timestamptz | UQ(dossier_id,revision); nouvelle révision après complément |
| complements_dossiers | id bigint PK; dossier_id FK dossiers; demande_par_id FK utilisateurs; motif text; exigences jsonb; statut varchar; reponse text nullable; date_demande timestamptz; date_reponse timestamptz nullable; date_cloture timestamptz nullable | statuts EN_ATTENTE,REPONDU,CLOTURE |
| decisions | id bigint PK; dossier_id FK dossiers; analyse_id FK analyses_dossiers; decide_par_id FK utilisateurs; type varchar; motif text nullable; montant_accorde numeric(19,2) nullable; duree_accordee int nullable; taux_accorde numeric(9,6) nullable; plafond_snapshot numeric(19,2); date_decision timestamptz | append-only; une décision VALIDATION finale par dossier |
| historique_statuts | id bigint PK; dossier_id FK dossiers; acteur_id FK utilisateurs nullable; ancien_statut varchar nullable; nouveau_statut varchar; action varchar; date_action timestamptz; commentaire text nullable | append-only |
| documents_dossiers | id bigint PK; dossier_id FK dossiers; fichier_id FK fichiers; type_document varchar; revision int; date_generation timestamptz | UQ(dossier_id,type_document,revision) |
| signature_otp_challenges | id uuid PK; document_id FK documents_dossiers; type_signataire varchar; utilisateur_id FK utilisateurs nullable; client_id FK clients nullable; digest varchar; expires_at timestamptz; tentatives int; consumed_at timestamptz nullable | exactement une identité; HMAC avec secret serveur |
| signatures_digitales | id bigint PK; document_id FK documents_dossiers; challenge_id FK signature_otp_challenges UQ; type_signataire varchar; date_signature timestamptz; empreinte_sha256 varchar | UQ(document_id,type_signataire) |
| credits | id bigint PK; reference varchar UQ; dossier_id FK dossiers UQ; montant numeric(19,2); taux numeric(9,6); duree_mois int; mensualite numeric(19,2); capital_restant_du numeric(19,2); date_deblocage date; statut varchar; version bigint | capital >=0; statut ACTIF,SOLDE |
| operations_deblocage | id uuid PK; dossier_id FK dossiers UQ; idempotency_key varchar UQ; request_hash varchar; statut varchar; reference_externe varchar nullable; mode varchar; date_creation timestamptz | EN_ATTENTE,CONFIRMEE,ECHEC,A_RECONCILIER |
| echeances | id bigint PK; credit_id FK credits; numero int; date_echeance date; montant_capital numeric(19,2); montant_interets numeric(19,2); statut varchar | UQ(credit_id,numero); total dérivé |
| remboursements | id bigint PK; credit_id FK credits; reference_paiement varchar UQ; montant numeric(19,2); date_paiement timestamptz; mode varchar; statut varchar | montant >0, mouvements immuables |
| affectations_remboursements | id bigint PK; remboursement_id FK remboursements; echeance_id FK echeances; capital numeric(19,2); interets numeric(19,2) | même crédit, sommes <= paiement et dû, transaction verrouillée |
| garanties | id bigint PK; credit_id FK credits; type varchar; designation text; statut varchar | ACTIVE,LIBEREE |
| alertes_impayes | id bigint PK; echeance_id FK echeances; date_ouverture date; niveau varchar; statut varchar; date_regularisation date nullable | une alerte ouverte par échéance |
| actions_recouvrement | id bigint PK; alerte_id FK alertes_impayes; acteur_id FK utilisateurs; type varchar; motif text; fichier_id FK fichiers nullable; date_action timestamptz | append-only |
| recharges_credits | id bigint PK; reference varchar UQ; ancien_credit_id FK credits; nouveau_dossier_id FK dossiers UQ; demande_par_id FK utilisateurs; valide_par_id FK utilisateurs nullable; solde_snapshot numeric(19,2); financement numeric(19,2); frais numeric(19,2); assurance numeric(19,2); statut varchar; version bigint | une demande ouverte par ancien crédit; net dérivé |
| mainlevees | id bigint PK; reference varchar UQ; garantie_id FK garanties; demande_par_id FK utilisateurs; valide_par_id FK utilisateurs nullable; statut varchar; motif text nullable; fichier_id FK fichiers nullable; version bigint | une demande active ou délivrée par garantie |
| assurances_credits | id bigint PK; reference varchar UQ; dossier_id FK dossiers; credit_id FK credits nullable; type varchar; capital numeric(19,2); taux_prime numeric(9,6); prime numeric(19,2); statut varchar; consentement_fichier_id FK fichiers nullable; date_effet date nullable | cohérence dossier/crédit; consentement requis |
| notifications | id bigint PK; destinataire_id FK utilisateurs; dossier_id FK dossiers nullable; titre varchar; message text; lue bool; date_creation timestamptz | index destinataire,lue,date |
| outbox | id uuid PK; type varchar; payload jsonb; statut varchar; attempts int; next_attempt_at timestamptz; correlation_id uuid | rejeu sûr; pas de secret en clair, payload sensible chiffré si indispensable |
# Convention du référentiel de démonstration

Par décision utilisateur, `credit_products.annual_rate` contient un pourcentage nominal annuel en `DECIMAL(9,6)` : `4.500000` représente `4,50 %`. Les futures simulations convertiront cette valeur en taux mensuel décimal par division par `1200`. Les attributs financiers Java sont représentés par `BigDecimal`. Les produits `DEMO_*` et leurs exigences sont des données de démonstration PFE, pas des conditions ou politiques officielles de Banque Populaire. V011 est placée dans `db/demo-migration` et chargée uniquement en dev/test.


## Dictionnaire des restrictions individuelles — V013

`user_permissions` porte uniquement des effets `DENY`. Une ligne relie un utilisateur et une permission existante, identifie l'acteur créateur, et conserve les dates ainsi que `ROWVERSION`. La clé UNIQUE utilisateur/permission interdit les doublons. La règle validée est : `permissions actives du rôle − restrictions individuelles`; aucun `ALLOW` individuel et aucune extension au-delà du rôle ne sont possibles. Les changements sont tracés dans `audit_logs` et pris en compte à la prochaine requête protégée, même avec un JWT déjà émis, car les autorités sont relues depuis SQL Server.

### CIN client — PHASE 05.2

`national_id` est saisie manuellement pour chaque personne physique; aucun générateur applicatif ne produit la CIN d'un client. V002 fixe `NVARCHAR(40)`, `ClientEntity` et les DTO appliquent la même limite, et le formulaire impose une saisie requise de 40 caractères maximum. Le backend retire les espaces extérieurs, normalise en majuscules, valide les contraintes d'entrée et vérifie l'unicité via `national_id_normalized`; la contrainte SQL reste l'autorité finale contre la concurrence. `clients.id` est le seul identifiant généré. Les CIN artificielles n'existent que dans les fixtures automatisées.

### Garanties — modèle logique PFE (V021)

`credit_applications 1—N application_guarantees`; chaque garantie proposée peut recevoir plusieurs `guarantee_assessments`, `guarantee_documents` et lignes `guarantee_history`. Une décision de validation relie zéro ou plusieurs garanties exigées via `decision_required_guarantees`; une garantie ne possède qu'une confirmation dans `guarantee_constitutions`. À la mise en place, chaque garantie exigée et confirmée devient une seule ligne `collaterals` liée au crédit créé. Le capital du crédit reste distinct de `estimated_asset_value` et de `secured_amount`.

Les colonnes historiques ajoutées à `collaterals` restent nullables. La migration ne devine ni type, ni valeur, ni document pour les garanties anciennes. L'état constitué décrit uniquement la confirmation documentaire PFE et ne vaut pas vérification juridique. `release_requests` suit séparément la demande, le certificat délivré et, le cas échéant, les éléments de radiation externe.