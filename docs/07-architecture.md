# Architecture technique et sécurité
Cible validée en PHASE 01 : monolithe modulaire (Modular Monolith), Java 21 LTS, Spring Boot 3.5.16, Angular 21.2, Microsoft SQL Server, Flyway et Hibernate en validation. Maven Wrapper 3.3.4 utilise Maven 3.9.11. Angular utilise TypeScript 5.9.3 strict, composants standalone, Router et Angular TestBed avec Karma/Jasmine. Pas de PostgreSQL, MySQL, H2, Docker, Docker Compose ni Testcontainers. Chaque module contient api (Controller/DTO), application (use cases/services), domain (règles et états), infrastructure (JPA, adaptateurs). Dépendances via interfaces, pas de contrôleur appelant directement un repository d'un autre module.

```mermaid
flowchart LR
 U[Employés] --> F[Angular]
 F --> S[Security + REST]
 S --> A[Services application]
 A --> D[Domain]
 A --> P[Repositories SQL Server]
 A --> O[Outbox]
 O --> W[Worker]
 W --> X[Adaptateurs SMTP OTP Core Banking simulé]
 A --> FS[Stockage privé PDF et pièces]
```

Transactions : verrou version dossier, contrainte unique sur signature et crédit, verrouillage transactionnel des affectations de paiements. L'outbox permet de reprendre les envois externes sans transaction distribuée; un timeout bancaire ne vaut pas échec, réconciliation obligatoire. Fichiers : taille et signature binaire, noms aléatoires, quarantaine/scan, accès authentifié, nettoyage des orphelins; aucun chemin fourni par utilisateur. PDF de contrat produit avant signature et lié par empreinte; certificat démo marqué sans valeur officielle. Secrets via environnement/gestionnaire, TLS, CORS liste blanche, CSRF selon transport de session, limitation login/reset/OTP, masquage PII, journal corrélé et audit append-only. Pas de comptes par défaut en production; profils démo séparés. Sauvegarde chiffrée et restauration testée. Aucun service externe réel n'est supposé disponible.

La configuration utilise les profils `dev`, `test` et `prod`. Les URLs, identifiants et options TLS SQL Server sont externalisés ; aucune valeur de secret n’est commise. `dev` pointe vers `credit360_db`, `test` vers `credit360_test`; les tests ne basculent jamais vers la base dev. Les comptes runtime et migrateur sont distincts : le premier n’a pas de privilège DDL, le second reçoit seulement les droits nécessaires aux migrations approuvées. Flyway est configuré pour SQL Server et détient les migrations. `spring.jpa.hibernate.ddl-auto=validate` pour tous les profils. Les scripts de création de bases/comptes sont des modèles séparés et ne sont pas exécutés par l’application.

La PHASE 01 ne fournit que l’infrastructure technique : configuration, gestion d’erreurs standard, validation, sécurité restrictive par défaut, CORS restrictive, OpenAPI, health check et modules vides. Elle ne fournit ni authentification complète, ni contrôleurs métier, ni tables métier.

Séparation métier : Auth, Client, Simulation, Dossier, Piece, Analyse, Complement, Decision, Document, Signature, Credit, Remboursement, Impaye, Recharge, Mainlevee, Assurance, Notification, Dashboard, Rapport, Admin. Les contrôleurs sont organisés par fonction, non par rôle; le catalogue API référence les contrôleurs proposés. Tâches système hors HTTP : détection impayés, réconciliation et outbox. Les paramètres d'autorisation dynamiques ne peuvent pas supprimer les invariants de domaine.

### Autorisations administratives individualisées

Le modèle reste RBAC avec restrictions individuelles seulement : `droits_effectifs = droits_actifs_du_rôle - DENY_utilisateur`. Il n'existe pas de `ALLOW` individuel. L'authentification relit la session, l'état du compte et du rôle et les permissions effectives depuis la base à chaque requête protégée; une restriction devient donc effective immédiatement pour un JWT existant. `EffectivePermissionService` centralise ce calcul au login et lors de la conversion du JWT.

La transaction publique `AdminService.createUser` est la frontière de création. Person, User, refus individuels et audit de succès partagent la transaction `REQUIRED`; `saveAndFlush` n'est pas un commit. Les exceptions applicatives runtime provoquent le rollback par défaut. La sonde de panne d'intégration n'est activable que sous le profil `test` avec une propriété de test. Aucune restriction n'utilise `REQUIRES_NEW`.
# Bloc 4 — Sécurité OTP et mode de démonstration

Les endpoints de signature internes vérifient JWT, permissions effectives, rôle et identité du signataire. Le signataire CONSEILLER doit être le créateur du dossier; le RESPONSABLE doit avoir une habilitation `active`, `can_validate` et dans sa période de validité couvrant le montant approuvé; il ne peut être le créateur. Le client est vérifié par la possession du code remis à l'adresse courriel enregistrée; le seul endpoint sans session interne est borné au challenge client UUID + OTP, reste protégé par CSRF et ne fournit aucun accès de lecture au dossier.

Le code OTP n'est jamais persisté en clair dans la base, renvoyé dans une réponse API ni inscrit dans les logs. Le profil local `dev` peut le déposer, uniquement si `CREDIT360_SIGNATURES_DEMO_MODE=true` et si le client réseau est loopback, dans une boîte utilisateur locale chiffrée, protégée par les permissions du compte Windows et consommable une seule fois par `Get-Credit360DemoOtp.ps1`. Les autres environnements envoient le code par SMTP configuré. La validation consomme le challenge une seule fois, applique expiration, tentatives plafonnées et limitation des renvois.

La mise en place ne contacte aucune banque et utilise uniquement `SIMULATION`. Les écritures de l'opération, du crédit, des échéances et du statut du dossier sont transactionnelles et protégées par clé d'idempotence/verrouillage SQL. UC-040 et tout le post-octroi restent non implémentés. D-03 demeure ouverte; UC-031/UC-032 restent inactifs.

Limite connue du parcours client : l'OTP est transmis à l'adresse email stockée sur le dossier, sans indicateur de vérification d'adresse dans le modèle actuel. Cela prouve la possession de cette boîte, pas l'identité nationale de son utilisateur. Une validation fonctionnelle/sécurité est nécessaire si une preuve d'identité plus forte est exigée. En démo locale loopback-only, le conseiller récupère le code hors bande sur la même machine et le remet directement au signataire.
