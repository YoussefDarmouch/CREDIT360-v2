# Installation de CRÉDIT 360° V2 sous Windows

Le dépôt contient le code source et les migrations. Aucun mot de passe ni compte de démonstration n’est livré en dur. Flyway crée le schéma; le catalogue `DEMO_*` est chargé par le profil `dev`. Les quatre comptes sont créés explicitement par le bootstrap local décrit ci-dessous.

## Prérequis

- Windows 10/11 64 bits et PowerShell 5.1 ou PowerShell 7.
- Java 21 LTS (JDK, `JAVA_HOME` configuré). Le backend utilise Spring Boot 3.5.16 et le wrapper Maven 3.3.4 fourni.
- Node.js 22 LTS avec npm; Angular 21.2 et TypeScript 5.9.3 sont verrouillés dans `frontend/package-lock.json`.
- Microsoft SQL Server 2022 (recommandé) ou SQL Server 2019, instance accessible depuis le poste. SQL Server Express convient pour un environnement local de démonstration.
- Un client SQL pour exécuter et vérifier les scripts, par exemple SQL Server Management Studio ou `sqlcmd`.

Docker, PostgreSQL, MySQL, H2 et Testcontainers ne sont pas utilisés.

## 1. Récupérer et configurer le projet

Cloner le dépôt GitHub privé dans un dossier de travail, par exemple `C:\Projets\CREDIT360-V2`, puis ouvrir PowerShell à sa racine. `.env` et les archives ZIP ne sont pas versionnés.

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\setup.ps1
```

Le script vérifie la présence de Java, Node.js et npm, crée `.env` depuis `.env.example` s’il n’existe pas et lance `npm ci`. `.env` reste local et ne doit pas être partagé. Le script conserve un `.env` déjà présent.

## 2. Préparer SQL Server

L’instance doit accepter TCP/IP. Autoriser les connexions réseau nécessaires et démarrer le service SQL Server. Pour une instance nommée, adaptez le serveur/port dans les URLs JDBC; le modèle fourni utilise `localhost:1433`.

Dans un outil SQL déjà authentifié, vérifiez d’abord l’état des bases. Si elles n’existent pas et que leur création est autorisée, examinez puis exécutez :

```text
infrastructure/sqlserver/01-create-databases.sql
```

Ce script crée `credit360_db` et `credit360_test` seulement si elles sont absentes; il ne supprime pas de base. Pour cette livraison, le démarrage de l’application utilise `credit360_db`. `credit360_test` est réservée aux tests et n’est jamais la cible du démarrage normal.

Créez des logins SQL dédiés, avec des secrets générés localement; n’utilisez pas `sa` comme compte applicatif. Les scripts de rôles fournis sont des modèles à examiner et adapter :

```text
infrastructure/sqlserver/02-provision-database-roles.template.sql
infrastructure/sqlserver/04-verify-effective-permissions.sql
```

Le fichier modèle ne contient ni login réel ni mot de passe. Utilisez le rôle runtime pour l’exécution et le rôle migrateur pour l’application des migrations selon le principe du moindre privilège. L’application requiert `CREDIT360_DB_USERNAME` et `CREDIT360_DB_PASSWORD`; la configuration séparée Flyway est prévue dans `.env.example` si elle est activée dans l’environnement.

## 3. Variables d’environnement

Ouvrez `.env` et renseignez au minimum :

- `CREDIT360_DB_URL`, `CREDIT360_DB_USERNAME`, `CREDIT360_DB_PASSWORD`;
- `CREDIT360_CORS_ALLOWED_ORIGIN` (par défaut `http://localhost:4200`);
- `CREDIT360_JWT_SECRET_BASE64`: clé aléatoire encodée en Base64, distincte de toute clé d’un autre environnement.

Pour générer une clé locale de 256 bits dans PowerShell :

```powershell
$bytes = [byte[]]::new(32)
[Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
[Convert]::ToBase64String($bytes)
```

Copiez la sortie dans `.env` sans l’inclure dans un ticket, un dépôt ou une capture d’écran. Le fichier `.env` est chargé par Spring Boot depuis le dossier racine ou `backend`; le script de démarrage charge aussi les variables dans son processus.

Les valeurs de connexion données dans `.env.example` sont des exemples locaux. `trustServerCertificate=true` convient uniquement à une instance locale de démonstration; configurez TLS et un certificat de confiance pour tout autre environnement.

## 4. Initialiser les comptes de démonstration

Dans `.env`, gardez ces quatre adresses synthétiques distinctes :

| Rôle | Adresse de connexion |
|---|---|
| Conseiller | `conseiller@example.test` |
| Analyste | `analyste@example.test` |
| Responsable | `responsable@example.test` |
| Administrateur | `administrateur@example.test` |

Choisissez un mot de passe local d’au moins 12 caractères (72 octets UTF-8 au maximum) et placez-le uniquement dans `.env` :

```dotenv
CREDIT360_ENABLE_DEMO_USERS=true
CREDIT360_DEMO_PASSWORD=<mot-de-passe-local-12-a-72-octets>
```

Les autres champs `CREDIT360_DEMO_*` contiennent des identités synthétiques, sans données réelles. Dans PowerShell, depuis la racine extraite, démarrez une fois le backend avec le bootstrap :

```powershell
.\scripts\start-backend.ps1 -InitializeDemoAccounts
```

Sur une base fraîche, le démarrage applique d’abord les migrations Flyway communes, qui créent les rôles et leur matrice de permissions, puis le bootstrap `local-demo-users` crée un utilisateur actif pour chaque rôle. Il fonctionne seulement avec le profil `dev`, ne modifie pas un compte existant et refuse les adresses dupliquées, inactives ou associées au mauvais rôle. Une relance avec les mêmes comptes et rôles ne crée pas de doublons. Les permissions sont celles de la matrice Flyway active; le bootstrap ne modifie pas cette matrice.

| Rôle | Adresse de démonstration par défaut |
|---|---|
| Conseiller | `conseiller@example.test` |
| Analyste | `analyste@example.test` |
| Responsable | `responsable@example.test` |
| Administrateur | `administrateur@example.test` |

Le même `CREDIT360_DEMO_PASSWORD` sert aux quatre comptes. Pour vérifier les connexions, laisser le backend lancé et ouvrir `http://localhost:4200`. Pour chacun des quatre rôles, saisir l’adresse exacte du tableau ci-dessus et le mot de passe défini dans `.env`; vérifier que la session s’ouvre et que le rôle affiché correspond à l’adresse. Se déconnecter avant de passer au compte suivant. Le backend renvoie aussi le rôle et les permissions effectives dans `POST /api/v1/auth/login` et `GET /api/v1/auth/me`.

Après l’initialisation, arrêter le backend avec `Ctrl+C` et remettre `CREDIT360_ENABLE_DEMO_USERS=false`. Conserver le mot de passe dans le `.env` local non versionné pour pouvoir réutiliser ces comptes; ne jamais le copier dans GitHub, un ticket, une capture d’écran ou un document partagé. La commande `-InitializeDemoAccounts` force le profil local `dev`; elle est réservée à une base locale de démonstration et ne doit jamais être utilisée avec une base ou un environnement de production. Le profil `prod` refuse le bootstrap.

## 5. Démarrer l’application

Dans une première fenêtre PowerShell :

```powershell
.\scripts\start-backend.ps1
```

Le backend démarre sur `http://localhost:8080`; Flyway applique les migrations communes et, avec le profil `dev`, le catalogue de démonstration V011. Le contrôle de santé est disponible sur `/actuator/health`.

Dans une deuxième fenêtre PowerShell, depuis le même dossier extrait :

```powershell
.\scripts\start-frontend.ps1
```

Ouvrir `http://localhost:4200`. La configuration Angular de développement appelle `http://localhost:8080/api/v1`.

## 6. OTP local via LOCAL_OUTBOX

Le transport OTP de démonstration écrit un message chiffré dans le répertoire local `~/.credit360/otp-outbox`. Pour activer ce mode, définir `CREDIT360_SIGNATURES_DEMO_MODE=true` dans `.env`, puis démarrer le backend avec le profil `dev`. Ne l’activez pas hors démonstration locale. Le backend crée et protège la clé du mailbox local; ne copiez pas le contenu du répertoire OTP sur une autre machine.

Après avoir demandé un OTP dans l’application, relever le `challengeId` retourné par l’API ou affiché dans l’écran de signature. Dans une fenêtre PowerShell :

```powershell
.\scripts\Get-Credit360DemoOtp.ps1 -ChallengeId 'GUID-RETOURNE-PAR-API'
```

La commande affiche le code à six chiffres une seule fois et consomme l’entrée. Un OTP expiré exige une nouvelle demande. Le paramètre `-Directory` permet d’indiquer le dossier d’outbox si `CREDIT360_SIGNATURES_DEMO_OUTBOX_DIRECTORY` a été personnalisé.

## Arrêt et dépannage

Arrêter chaque processus avec `Ctrl+C`. Si Flyway signale une erreur de connexion, vérifier le service SQL Server, l’URL, le port, les identifiants et les droits du login sur `credit360_db`. Si la création des comptes échoue, confirmer le profil `dev`, l’activation explicite, les champs `CREDIT360_DEMO_*` et l’absence de conflit d’adresse. Ne lancez pas le profil `test` sur la base de développement.

Les références de conception, scénarios métier, modèle physique et contrat API sont dans `docs/`. Le cahier fonctionnel reste la référence métier prioritaire, sous réserve des décisions V2 documentées dans `docs/01-vision-regles.md`.
