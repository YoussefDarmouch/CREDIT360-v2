# PHASE 05.2 — Gestion des clients

## Décisions de périmètre

- Le client métier est une personne physique, y compris un professionnel indépendant. Les personnes morales sont hors périmètre.
- `dbo.person` reste réservé aux collaborateurs internes liés à `users`; elle n'est pas réutilisée pour les clients.
- UC-007, UC-008 et UC-009 couvrent respectivement la création, la consultation/recherche et la modification des coordonnées. Les simulations et dossiers restent hors de cette phase.
- Un conseiller voit les clients qu'il a créés ou ceux qui sont liés à une demande (`credit_applications`) qu'il a créée. Le filtre est appliqué dans la requête avant pagination. L'absence et l'inaccessibilité d'une fiche produisent la même réponse 404.
- La CIN est unique après `UPPER(LTRIM(RTRIM(...)))`, conformément à la colonne calculée persistée et contrainte unique de V002. Un doublon retourne 409 générique sans révéler l'identité existante.
- La CIN officielle est obligatoirement saisie manuellement par le conseiller. Le système ne la génère jamais pour un client réel; seul `clients.id` est généré automatiquement. Le backend normalise, valide les contraintes du contrat et contrôle l'unicité. V002, `ClientEntity`, les DTO et le formulaire limitent `national_id` à 40 caractères. Aucun motif réglementaire de CIN n'étant défini dans les références, aucun format national supplémentaire n'est inventé.
- La CIN, le nom et le prénom sont immuables après création. Téléphone, email, adresse et profession sont modifiables. Aucune suppression ou désactivation n'est prévue.
- Les détails de demande/crédit ne sont pas copiés dans le client. Les snapshots nécessaires à un futur dossier sont à traiter dans la phase des dossiers.
- Chaque mutation est transactionnelle et auditée sans inclure les données personnelles dans les détails libres de l'audit. La concurrence d'édition utilise `ROWVERSION` et `If-Match`.

## Modèle existant utilisé

V002 fournit déjà `dbo.clients`: `id BIGINT IDENTITY`, `national_id NVARCHAR(40)`, `national_id_normalized` calculée, `last_name NVARCHAR(120)`, `first_name NVARCHAR(120)`, `phone NVARCHAR(40)`, `email NVARCHAR(320) NULL`, `address NVARCHAR(1000)`, `profession NVARCHAR(160)`, `created_by_user_id` FK vers `users`, dates `DATETIMEOFFSET(7)` et `row_version ROWVERSION`. La contrainte unique porte sur l'identifiant normalisé; aucun changement de schéma n'est requis.

`credit_applications.client_id` rattache une demande au client et `created_by_user_id` fournit le lien de visibilité conseiller. `person` et `users` représentent uniquement les collaborateurs et leurs comptes. Aucun client fictif n'est inséré.

## API livrée

Préfixe `/api/v1/clients`; toutes les routes exigent une session JWT valide et les permissions effectives UC. Les mutations exigent CSRF selon la configuration globale.

| Méthode | Contrat | Règle |
|---|---|---|
| GET `/` | `q`, `page`, `size` → page de fiches | UC-008; recherche CIN/nom/prénom; taille limitée à 100; périmètre serveur |
| GET `/{id}` | `ClientDto` | UC-008; ressource absente ou hors périmètre: même 404 |
| POST `/` | `nationalId`, `firstName`, `lastName`, `phone`, `email?`, `address`, `profession` → 201 + `Location` | UC-007; créateur tiré du JWT; CIN normalisée; conflit 409 |
| PATCH `/{id}` | `phone`, `email?`, `address`, champs de profil V014 facultatifs, en-tête `If-Match` avec version opaque → `ClientDto` | UC-009; téléphone/adresse requis; valeurs V014 nulles conservent les données existantes; version périmée: 409 |

Les DTO ne contiennent jamais `createdByUserId` en entrée. Le client peut accéder en lecture aux fiches selon la matrice UC-008; le backend réserve création et modification à CONSEILLER, RESPONSABLE et ADMINISTRATEUR dotés respectivement d'UC-007/UC-009. Aucun acteur ne peut modifier identité/CIN par ce contrat.

## Interface

La page `/clients` fournit recherche, pagination, création et accès à la fiche. `/clients/:id` présente l'identité, les coordonnées et dates; l'édition est limitée aux coordonnées et envoie `If-Match`. Les rôles, routes et actions sont contrôlés par les permissions effectives, avec vérification backend faisant autorité. Chargement, liste vide, erreurs API, succès, 403, 404 et conflits 409 ont des rendus distincts. Pas de données bancaires de démonstration.

## Vérification et limites

Tests prévus/ajoutés: normalisation et unicité CIN, audit sans PII, visibilité conseiller, lien par demande, pagination après filtrage, 404 non révélateur, champs d'identité immuables, permissions d'API, version obsolète, rollback des mutations, courses concurrentes à la création, et rendu DOM/navigation Angular. Les CIN aléatoires sont exclusivement produites par `ClientTestIds` dans les tests automatisés; elles ne doivent être utilisées ni dans les données métier de développement ni en production. Les scénarios d'intégration SQL Server s'exécutent uniquement avec les variables `CREDIT360_TEST_*` pointant sur `credit360_test`.

Les règles de client personne morale, suppression/désactivation, attribution d'un portefeuille de clients et historique détaillé des anciennes coordonnées ne sont pas définis ici et ne sont pas implémentés. Les colonnes historiques `users.email` et `users.full_name` ainsi que les validations administratives complémentaires restent reportées.

### PHASE 05.2.1 — enrichissement de la fiche Client

V014 ajoute les champs `birthDate`, `maritalStatus`, `dependentsCount`, `city`, `country` et `employmentStatus` au DTO client. POST exige `birthDate` (ISO `YYYY-MM-DD`, passée ou égale au jour courant), ville, pays et une situation professionnelle parmi les codes documentés; `country` est initialisé à « Maroc » dans le formulaire mais reste modifiable. Situation familiale et personnes à charge restent optionnelles; les dépendants doivent être positifs ou nuls. `profession` reste distincte et devient optionnelle uniquement pour les statuts `RETRAITE` et `SANS_EMPLOI`.

PATCH accepte les coordonnées et données familiales/professionnelles. Seuls téléphone et adresse sont obligatoires pour cette opération; les nouvelles informations peuvent rester absentes afin de ne pas bloquer une fiche historique. Une valeur V014 non nulle est validée et appliquée; une valeur nulle conserve la valeur stockée. `birthDate` ne peut compléter qu'une fiche dont la date est NULL; toute tentative de changement d'une date déjà renseignée est rejetée. Le couple If-Match/ROWVERSION demeure requis; la complétion utilise un événement d'audit distinct et sans PII. V014 est commune dev/test/prod mais n'introduit aucune donnée de démonstration. Elle n'a pas été appliquée à `credit360_db`.
