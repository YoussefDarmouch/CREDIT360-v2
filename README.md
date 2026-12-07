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
