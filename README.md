# CRÉDIT 360° V2 — Référentiel de conception
Version 0.1 — règles métier proposées, décisions métier à valider. Architecture technique initialisée le 3 décembre 2026.

Objectif : reconstruire une application bancaire de démonstration, de la demande de crédit à la clôture. Le code V1 reste intact. Ce référentiel est le point de départ du développement, non une certification bancaire ni un constat du code existant.

## Références fonctionnelles et priorité

Le document [docs/CAHIER_DES_CHARGES_CONCEPTION_BDD.md](docs/CAHIER_DES_CHARGES_CONCEPTION_BDD.md) est la référence fonctionnelle et métier prioritaire de CRÉDIT 360° V2. Il est conservé sans modification. L'ordre de priorité est : (1) ce cahier des charges, (2) les décisions explicitement validées par l'utilisateur, (3) les documents de conception V2 pour les détails cohérents avec les deux premières sources, (4) AGENTS.md pour les règles de développement et de qualité. Les spécifications V2 contradictoires ou ambiguës sont documentées dans docs/01-vision-regles.md et ne deviennent pas des règles métier sans arbitrage humain.

## Ordre de lecture
1. `docs/01-vision-regles.md` : périmètre, décisions ouvertes, règles.
2. `docs/02-acteurs-permissions.md` : autorisations et périmètres.
3. `docs/03-use-cases.md` et `docs/uml/` : workflows et cas d'utilisation.
4. `docs/04-donnees.md` : MCD, MLD, dictionnaire et contraintes.
5. `docs/05-api.md` : contrat REST de conception.
6. `docs/06-frontend.md` : navigation et pages.
7. `docs/07-architecture.md` : architecture et sécurité.
8. `docs/bdd/`, `docs/08-tests.md`, `docs/traceabilite.csv` : critères et tests.
9. `docs/09-roadmap.md` : ordre d'implémentation.

Les identifiants UC, RG et T sont stables. Les diagrammes sont des sources Mermaid/PlantUML, éditables. Le cahier des charges prioritaire et les décisions utilisateur gouvernent les règles métier; les identifiants de démonstration n'ont pas à être reproduits.

## Décisions techniques validées — PHASE 01

- Backend : Java 21 LTS, Spring Boot 3.5.16, Maven Wrapper 3.3.4 (Maven 3.9.11), Spring Data JPA/Hibernate, Microsoft JDBC Driver 12.10.2 pour SQL Server, Flyway, Spring Security et JWT.
- Frontend : Angular 21.2, Angular CLI 21.2, TypeScript 5.9.3 strict, composants standalone, Angular Router et Angular TestBed avec Karma/Jasmine. Playwright sera ajouté à la phase E2E.
- Base : Microsoft SQL Server. Bases prévues : `credit360_db` pour le développement et `credit360_test` pour les tests. PostgreSQL, MySQL, H2, Docker et Testcontainers sont exclus.
- Architecture : Modular Monolith ; contrôleurs par domaine métier. Les règles métier et workflows existants sont conservés ; cette décision technique ne les approuve ni ne les modifie.
- Hibernate utilise `validate`; Flyway sera l’autorité des évolutions de schéma. Aucune table métier n’est créée pendant la PHASE 01.
- Les paramètres de connexion sont fournis par variables d’environnement. Les scripts SQL de préparation sont des modèles à examiner et ne sont pas exécutés automatiquement.

Voir [docs/07-architecture.md](docs/07-architecture.md), [docs/04-donnees.md](docs/04-donnees.md), [docs/08-tests.md](docs/08-tests.md), le [guide de configuration SQL Server locale](docs/LOCAL-SETUP-SQLSERVER.md) et [docs/DEVELOPMENT-STATUS.md](docs/DEVELOPMENT-STATUS.md) pour les détails et l'état vérifié de l'environnement.

Le catalogue `DEMO_*` est chargé par la migration Flyway V011 uniquement avec les profils `dev` et `test` (`classpath:db/demo-migration`). Le profil `prod` utilise exclusivement `classpath:db/migration`; V011 est réservé à ce seed et les prochaines migrations communes commenceront à V012. Ces produits et exigences sont des fixtures de démonstration PFE, pas des conditions officielles.

Le MPD SQL Server, le dictionnaire physique et les arbitrages de la PHASE 02 sont documentés dans [docs/04-modele-physique.md](docs/04-modele-physique.md). Les migrations Flyway de cette phase ne sont exécutées que sur credit360_test avant toute validation humaine distincte de leur application sur credit360_db.

## Installation locale sous Windows

CRÉDIT 360° V2 utilise **Microsoft SQL Server uniquement**. MySQL, PostgreSQL, H2, Docker et Testcontainers ne sont pas pris en charge.

### Prérequis

- Windows 10/11 et PowerShell 5.1 ou PowerShell 7.
- JDK 21 avec `JAVA_HOME` configuré.
- Node.js 22 LTS et npm.
- Microsoft SQL Server 2019 ou 2022 (Express convient à la démonstration).

### Installation et démarrage

1. Cloner le dépôt GitHub privé et ouvrir PowerShell à sa racine.
2. Exécuter `Set-ExecutionPolicy -Scope Process Bypass`, puis `.\scripts\setup.ps1`. Le script crée `.env` depuis `.env.example` s’il n’existe pas et exécute `npm ci`.
3. Vérifier/créer `credit360_db` et `credit360_test` avec les scripts décrits dans [la procédure SQL Server](docs/LOCAL-SETUP-SQLSERVER.md). Renseigner dans `.env` les identifiants runtime SQL et `CREDIT360_JWT_SECRET_BASE64`; ne jamais partager ce fichier.
4. Initialiser les comptes de démonstration comme décrit ci-dessous, puis lancer `.\scripts\start-backend.ps1`.
5. Dans une autre fenêtre PowerShell, lancer `.\scripts\start-frontend.ps1`, puis ouvrir `http://localhost:4200`.

Le backend utilise Java 21, Spring Boot 3.5.16 et le Maven Wrapper fourni (`backend\mvnw.cmd`). Le frontend utilise Angular 21.2; `frontend\package-lock.json` fixe ses dépendances. Flyway applique les migrations communes et le seed catalogue `V011` seulement avec les profils `dev` et `test`. Le profil `prod` ne charge pas le seed de démonstration.

### Comptes de démonstration

Aucun mot de passe ni compte de démonstration n’est livré en dur. Dans `.env`, conserver les adresses synthétiques par défaut (`conseiller@example.test`, `analyste@example.test`, `responsable@example.test`, `administrateur@example.test`), définir un mot de passe local de 12 à 72 octets, puis activer temporairement `CREDIT360_ENABLE_DEMO_USERS=true`. Exécuter `.\scripts\start-backend.ps1 -InitializeDemoAccounts` une fois sur une base locale. Le bootstrap crée les rôles conseiller, analyste, responsable et administrateur uniquement sous le profil `dev`; il refuse les adresses répétées et ne réattribue pas les comptes existants. Après la création, arrêter le backend et remettre le paramètre à `false`. Conserver le mot de passe uniquement dans le `.env` local non versionné pour pouvoir se connecter aux quatre comptes; ne jamais le publier ni le committer.

Les instructions détaillées (SQL Server, configuration, OTP local) sont dans [INSTALLATION.md](INSTALLATION.md).

### OTP de démonstration

Pour la boîte locale, activer `CREDIT360_SIGNATURES_DEMO_MODE=true` dans `.env`. Après une demande de signature, récupérer le `challengeId`, puis exécuter `.\scripts\Get-Credit360DemoOtp.ps1 -ChallengeId '<GUID>'`. Le script de dépôt reste à `infrastructure\sqlserver\Get-Credit360DemoOtp.ps1`; le wrapper vérifié ci-dessus le délègue à ce chemin. Le code est consommé en une seule lecture. Ne pas partager le dossier outbox ni sa clé locale.
