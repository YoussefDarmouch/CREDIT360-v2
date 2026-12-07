# PHASE 05.3 — Simulation de crédit (UC-010)

## Périmètre

Le module expose la simulation indicative à tous les rôles ayant la permission effective UC-010. Il réutilise le catalogue actif (`credit_products`) et la table `credit_simulations`; il ne crée aucun dossier. Le choix d’un client est facultatif et exige également UC-008 ainsi que le contrôle d’accès du module Clients. L’historique et le détail sont restreints au créateur de la simulation.

## Calcul et règles

`annual_rate` est un pourcentage nominal annuel : `4.500000` représente 4,50 %, et `i = annual_rate / 1200`. Pour le capital `P` et `n` mois, `M = P × i / (1 − (1+i)^−n)`; si `i = 0`, `M = P/n`. Les calculs intermédiaires emploient `BigDecimal` / `MathContext.DECIMAL128`. La mensualité affichée est arrondie HALF_UP à deux décimales; le total est calculé à partir de la mensualité intermédiaire exacte multipliée par `n`, puis arrondi à deux décimales; les intérêts sont total moins capital. Le ratio d’endettement est calculé avec la mensualité exacte non arrondie puis rendu à six décimales. L’éligibilité compare le ratio exact au seuil inclusif configuré dans `system_parameters.MAX_DEBT_RATIO_PERCENT` (45 % à l’initialisation PFE). Aucun frais ni assurance n’est ajouté. Le résultat d’éligibilité n’est pas une décision d’octroi.

Le conseiller saisit en une seule donnée le total de ses charges mensuelles de crédit existantes, mensualités comprises, pour éviter un double comptage. Sont refusés : produit absent/inactif, capital ou durée hors bornes actives, revenu non positif, charges négatives, paramètre absent/invalide, permission manquante ou client non accessible. Les refus ne produisent pas de simulation. Un résultat dépassant le seuil est cependant enregistré comme non éligible.

## Modèle physique — migration corrective additive V015

V003 conserve les entrées, résultats, taux appliqué, code produit, créateur et horodatage. V015 ajoute `client_id BIGINT NULL` avec FK vers `dbo.clients(id)` (NO ACTION), `product_label_snapshot NVARCHAR(150) NULL` et un index filtré sur client/date. Les anciennes lignes gardent NULL dans ces deux colonnes. Le snapshot de libellé évite que les modifications ultérieures du catalogue réécrivent le sens de l’historique; le taux est déjà enregistré dans V003. V015 insère `MAX_DEBT_RATIO_PERCENT=45.000000` uniquement si la clé n’existe pas et n’écrase aucune valeur existante. Il ne crée pas de table métier ni de donnée client/dossier.

V015 est une migration commune au schéma; les produits `DEMO_*` restent fournis par le seed séparé V011 uniquement en dev/test. La migration V015 n’a pas été appliquée sur `credit360_db` par cette intervention.

## Contrat REST

- `POST /api/v1/simulations` — authority UC-010. Corps : `{productCode, clientId?, principalAmount, durationMonths, monthlyIncome, monthlyCharges}`. Les valeurs financières sont décimales et le serveur les recalcule depuis le produit courant.
- `GET /api/v1/simulations?page=0&size=20` — UC-010, historique du seul créateur.
- `GET /api/v1/simulations/{id}` — UC-010, ressource du seul créateur; absent/hors périmètre renvoie 404.
- Les réponses conservent les montants et taux en chaînes décimales exactes, le client facultatif, le code/libellé/taux snapshot, le ratio, le résultat et l’horodatage.
- Une association client requiert aussi UC-008. Le serveur vérifie visibilité et périmètre avec le service Clients.
- Audit `CREDIT_SIMULATION_CREATED` sans montant, revenu, charges ni données client dans le détail. La persistance et cet audit participent à la transaction de création.

## Workflow

```mermaid
sequenceDiagram
  actor U as Utilisateur autorisé
  participant UI as Angular
  participant API as CreditSimulationController
  participant S as CreditSimulationService
  participant DB as SQL Server
  U->>UI: Saisit produit, paramètres et client facultatif
  UI->>API: POST /simulations (JWT, CSRF)
  API->>API: Vérifie UC-010 et UC-008 si client
  API->>S: Créer avec l'identité du JWT
  S->>DB: Lire produit actif, seuil et périmètre client
  S->>S: Valider bornes et recalculer BigDecimal
  S->>DB: Insérer simulation avec snapshots et audit
  DB-->>UI: Résultat indicatif enregistré
```

## Frontend

La route `/simulations` est gardée par AuthGuard et PermissionGuard UC-010. Le layout métier n’affiche le lien que si la permission effective le permet. Le catalogue, les clients accessibles et l’historique sont chargés par les API; aucun produit ni résultat n’est mocké dans l’application normale. L’association client est cachée sans UC-008. États de chargement, erreur, catalogue/historique vide, soumission et résultat sont distincts. Le taux affiche explicitement `%`, montants `MAD`, durée en mois. Les erreurs 400/403 sont rendues sans masquer le résultat du serveur.

## Traçabilité et validations

Les tests prévus couvrent calcul à taux nul/positif, cas de référence, seuil exact/sous/sur, bornes, revenu/charges invalides, produit inactif, absence de permission, client hors périmètre, absence de mutation après refus, historique isolé, snapshots catalogue et migration V015. Les tests SQL Server sont limités à `credit360_test`. D-03 reste ouvert et UC-032 inactif. Dashboard Conseiller et Nouveau dossier restent hors périmètre jusqu’à validation humaine de la simulation.
