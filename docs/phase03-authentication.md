# PHASE 03 — Authentification et sécurité

## Périmètre livré

Le module `modules/auth` s'appuie sur les tables existantes `users`, `roles`, `permissions`, `role_permissions`, `sessions`, `password_reset_tokens` et `audit_logs`. Aucune migration n'est ajoutée et V001–V009 restent inchangées. Hibernate demeure en mode `validate`.

Les permissions sont chargées depuis la base à la connexion et à chaque authentification d'une requête protégée. Une modification de rôle, de permission ou la révocation d'une session prend donc effet côté serveur sans dépendre du menu Angular. Les rôles sont les quatre rôles seedés. L'accès REST est refusé par défaut; les endpoints métier futurs devront utiliser les codes UC comme autorités et vérifier aussi périmètre, état, seuil et identité de l'acteur.

Les mots de passe sont encodés BCrypt. Les refresh tokens et jetons de réinitialisation sont aléatoires et seuls leurs condensats SHA-256 sont persistés. L'access token JWT est court et configurable; toute requête vérifie la session et l'état actuel du compte. Le refresh token n'est délivré que dans le cookie HttpOnly `C360_REFRESH`; les mutations utilisent le jeton CSRF obtenu sur `/csrf`. Le frontend conserve l'access token et le jeton CSRF en mémoire uniquement.

## API disponible

Préfixe commun : `/api/v1/auth`.

| Méthode | Route | Accès | Réponse et comportement |
|---|---|---|---|
| GET | `/csrf` | public | Jeton CSRF renvoyé au client; cookie CSRF HttpOnly |
| POST | `/login` | public + CSRF | `AuthResponse` avec access token, durée et profil; cookie refresh HttpOnly |
| POST | `/refresh` | public + CSRF + cookie refresh | Rotation atomique du refresh token et nouvel access token |
| POST | `/logout` | UC-002 + CSRF | Révoque la session courante, efface le cookie |
| GET | `/me` | UC-005 | Profil et permissions actuelles |
| POST | `/change-password` | UC-006 + CSRF | Vérifie l'ancien secret, change le mot de passe et révoque les sessions |
| POST | `/forgot-password` | public + CSRF | Réponse générique `202`; envoi SMTP si le compte actif existe |
| POST | `/reset-password` | public + CSRF | Consomme le jeton à usage unique, change le mot de passe et révoque les sessions |

Les erreurs utilisent le format global `ApiError`; les accès anonymes renvoient 401 et les permissions absentes 403. La documentation OpenAPI est publiée par la configuration Springdoc existante.

## Configuration locale

`Set-Credit360Environment.ps1` peut générer des secrets JWT aléatoires temporaires dans le processus PowerShell. Les valeurs ne doivent pas être copiées dans Git ni dans les journaux. Configurer aussi le serveur SMTP par les variables `CREDIT360_SMTP_*` et l'URL Angular de réinitialisation `CREDIT360_PASSWORD_RESET_BASE_URL`. Le profil `prod` exige le cookie Secure; le mode local peut rester HTTP.

Premier administrateur local : définir `CREDIT360_BOOTSTRAP_ADMIN_EMAIL`, `CREDIT360_BOOTSTRAP_ADMIN_FIRST_NAME`, `_LAST_NAME`, `_REGISTRATION`, `_FUNCTION` (avec le préfixe complet) et `CREDIT360_BOOTSTRAP_ADMIN_PASSWORD` dans le processus PowerShell, puis démarrer le profil `dev,local-bootstrap` une seule fois. Ces valeurs doivent être saisies localement, jamais déduites du nom d'affichage historique. Le démarrage est refusé hors profil `dev`, si un administrateur actif existe déjà, ou si le rôle seedé manque.

Comptes de démonstration : cette opération est distincte et réservée aux profils `dev,local-demo-users` avec `CREDIT360_ENABLE_DEMO_USERS=true`. Définir les quatre variables e-mail `CREDIT360_DEMO_CONSEILLER_EMAIL`, `CREDIT360_DEMO_ANALYSTE_EMAIL`, `CREDIT360_DEMO_RESPONSABLE_EMAIL` et `CREDIT360_DEMO_ADMINISTRATEUR_EMAIL`, puis saisir un unique `CREDIT360_DEMO_PASSWORD` local (12 caractères minimum, maximum 72 octets UTF-8). Chaque **nouveau** compte exige aussi les variables `CREDIT360_DEMO_<ROLE>_FIRST_NAME`, `_LAST_NAME`, `_REGISTRATION` et `_FUNCTION`, renseignées localement avec des données choisies par l'utilisateur. Les comptes existants sont reconnus et conservés sans ces nouvelles valeurs. Les nouveaux mots de passe sont stockés en BCrypt. Le provisionnement est idempotent : les comptes actifs déjà liés au bon rôle sont laissés intacts; une adresse existante inactive ou associée à un autre rôle provoque un refus avant toute insertion. Aucun compte de démonstration n'est créé automatiquement sans ce profil explicite.

Le profil `local-demo-users` est non-web : la commande démarre Spring, vérifie JPA/Flyway et exécute le bootstrap, puis le processus se termine. Relancer ensuite le backend normalement avec le profil `dev` pour utiliser l'interface.

La configuration `SecurityConfig` est chargée uniquement dans un contexte web servlet. Le profil one-shot non-web n'a donc pas de bean `HttpSecurity` ni de chaîne de filtres HTTP; il conserve le `PasswordEncoder`, les repositories et les services nécessaires au bootstrap. Dans le profil `dev` normal, Spring crée la chaîne de sécurité HTTP complète. La non-régression est couverte par `LocalAccountBootstrapTest` (contexte non-web) et `SecurityConfigTest` (requêtes servlet protégées).

Procédure PowerShell, à exécuter depuis la racine du workspace dans une session locale. Si les variables SQL ne sont pas déjà présentes, la première commande les configure dans ce processus et demande les identifiants sans les afficher :

```powershell
. .\infrastructure\sqlserver\Set-Credit360Environment.ps1

$env:CREDIT360_ENABLE_DEMO_USERS = 'true'
$env:CREDIT360_DEMO_ADMINISTRATEUR_EMAIL = 'admin@credit360.ma'
$env:CREDIT360_DEMO_CONSEILLER_EMAIL = 'conseiller@credit360.ma'
$env:CREDIT360_DEMO_ANALYSTE_EMAIL = 'analyste@credit360.ma'
$env:CREDIT360_DEMO_RESPONSABLE_EMAIL = 'responsable@credit360.ma'

# Pour les comptes encore absents, saisir localement les informations professionnelles réelles/de démonstration choisies.
foreach ($role in 'ADMINISTRATEUR','CONSEILLER','ANALYSTE','RESPONSABLE') {
    foreach ($field in 'FIRST_NAME','LAST_NAME','REGISTRATION','FUNCTION') {
        $name = "CREDIT360_DEMO_${role}_${field}"
        [Environment]::SetEnvironmentVariable($name, (Read-Host $name), 'Process')
    }
}

$secureDemoPassword = Read-Host 'Mot de passe commun des comptes de démonstration' -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureDemoPassword)
try {
    $env:CREDIT360_DEMO_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
}
finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    $secureDemoPassword.Dispose()
}

Push-Location .\backend
try {
    .\mvnw.cmd -ntp -Dspring-boot.run.profiles=dev,local-demo-users spring-boot:run
}
finally {
    Pop-Location
}

Remove-Item Env:CREDIT360_DEMO_PASSWORD
Remove-Item Env:CREDIT360_ENABLE_DEMO_USERS
Remove-Item Env:CREDIT360_DEMO_ADMINISTRATEUR_EMAIL
Remove-Item Env:CREDIT360_DEMO_CONSEILLER_EMAIL
Remove-Item Env:CREDIT360_DEMO_ANALYSTE_EMAIL
Remove-Item Env:CREDIT360_DEMO_RESPONSABLE_EMAIL
foreach ($role in 'ADMINISTRATEUR','CONSEILLER','ANALYSTE','RESPONSABLE') {
    foreach ($field in 'FIRST_NAME','LAST_NAME','REGISTRATION','FUNCTION') {
        Remove-Item "Env:CREDIT360_DEMO_${role}_${field}"
    }
}

Push-Location .\backend
try {
    .\mvnw.cmd -ntp -Dspring-boot.run.profiles=dev spring-boot:run
}
finally {
    Pop-Location
}
```

La première exécution crée les comptes absents. Une relance avec la même configuration ne modifie pas les comptes déjà actifs et correctement associés à leur rôle. Le compte runtime et le migrateur utilisés restent ceux du profil `dev`, vers `credit360_db`; aucun script SQL ni migration n'est ajouté par cette procédure.

Exemple de préparation des mots de passe sans les inscrire dans la commande ni les afficher :

```powershell
$secure = Read-Host 'Mot de passe local (12 caractères minimum)' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $env:CREDIT360_BOOTSTRAP_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
```

Lancer ensuite depuis `backend` :

```powershell
.\mvnw.cmd -ntp -Dspring-boot.run.profiles=dev,local-bootstrap spring-boot:run
```

Après création, fermer le processus et nettoyer les variables `CREDIT360_BOOTSTRAP_ADMIN_*` de la session. Ne jamais activer ce profil en production ou en test.

## Tests et limites

Les 24 tests backend unitaires/sécurité ciblés sont exécutés avec succès; ils ne remplacent pas la suite d'intégration SQL. Les tests Spring/SQL restent exclusivement sur `credit360_test` et doivent être rejoués dans la session PowerShell configurée. Les scénarios d'administration des utilisateurs, la limitation des tentatives, MFA, révocation administrative et gestion complète des habilitations ne sont pas dans cette phase.

