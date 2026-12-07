# Configuration locale SQL Server

Ce guide prépare la configuration sans deviner de login ni de mot de passe. `trustServerCertificate=true` est limité à l’instance locale de développement signalée par l’utilisateur. Ne pas réutiliser cette option en production.

## Bases et logins

1. Dans l’outil SQL Server déjà authentifié, vérifier d’abord que `credit360_db` et `credit360_test` existent. La PHASE 01.1 n’a pas pu lire le catalogue SQL Server sans identifiants SQL disponibles dans le workspace.
2. Si une base manque et que sa création est autorisée, un administrateur peut examiner puis exécuter `infrastructure/sqlserver/01-create-databases.sql`. Le script ne supprime ni ne modifie une base déjà présente.
3. Créer via l’outil SQL Server quatre logins d’application distincts avec des secrets générés localement : runtime dev, migrateur dev, runtime test et migrateur test. Ne pas utiliser `sa` comme compte applicatif. Les logins doivent avoir seulement les droits de leurs rôles respectifs.
4. Dans `02-provision-database-roles.template.sql`, remplacer les quatre références `*_login` par les logins réellement créés. Relire chaque `USE` et chaque grant. Exécuter les parties dev uniquement si cette modification est autorisée ; les parties test ne ciblent que `credit360_test`. Le template ne crée aucun login et ne contient aucun mot de passe.

## Variables d’environnement

Les propriétés Spring Boot utilisent les douze variables `CREDIT360_DB_*`, `CREDIT360_FLYWAY_DB_*`, `CREDIT360_TEST_DB_*` et `CREDIT360_TEST_FLYWAY_DB_*`. Les URL locales préremplies sont dans `.env.example`. Spring Boot ne charge pas automatiquement ce fichier : il sert de référence.

Après création des logins, lancer PowerShell depuis la racine du workspace et saisir localement les quatre identifiants :

```powershell
. .\infrastructure\sqlserver\Set-Credit360Environment.ps1
```

Le script demande chaque login et mot de passe sans afficher les mots de passe, les conserve uniquement dans l’environnement du processus PowerShell courant et de ses processus enfants, puis configure les URL connues. Il ne persiste pas les secrets. Le compte de test et son migrateur sont toujours associés à `credit360_test`.

Pour confirmer qu’aucun mot de passe ne sera transmis dans une commande ou un rapport, ne passez jamais de valeur de secret à `mvn`, `sqlcmd`, Git ou une ligne de commande. Lancez ensuite les commandes Maven depuis cette même fenêtre PowerShell.

## Vérifications

Commencer par l’inspection en lecture seule des deux bases et des grants dans l’outil SQL Server. Le démarrage du profil test lance Flyway ; avant de le faire, confirmer que `CREDIT360_TEST_FLYWAY_DB_URL` cible bien `credit360_test`. Aucun test ne doit utiliser `credit360_db`. Ne pas exécuter le script de création des bases ni le template de rôles avant d’avoir vérifié l’état réel et obtenu l’autorisation requise.
