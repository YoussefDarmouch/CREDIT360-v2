# Activités — Admin

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-062 — Créer utilisateur

```mermaid

flowchart TD

 A["Créer utilisateur"] --> B{"Admin habilité et email unique ?"}

 B -- Oui --> C["Compte créé avec invitation sécurisée"]

 B -- Non ou alternative --> D["Email existant: 409"]

```

## UC-063 — Modifier utilisateur

```mermaid

flowchart TD

 A["Modifier utilisateur"] --> B{"Admin habilité, version correcte ?"}

 B -- Oui --> C["Compte actualisé; sessions révoquées si rôle/activation change"]

 B -- Non ou alternative --> D["Désactivation dernier admin actif: 409"]

```

## UC-064 — Modifier permissions

```mermaid

flowchart TD

 A["Modifier permissions"] --> B{"Permission administrative, règles de garde respectées ?"}

 B -- Oui --> C["Matrice mise à jour et sessions impactées révoquées"]

 B -- Non ou alternative --> D["Auto-élévation ou suppression garde-fou: 403"]

```

## UC-065 — Gérer produit crédit

```mermaid

flowchart TD

 A["Gérer produit crédit"] --> B{"Bornes et taux cohérents ?"}

 B -- Oui --> C["Nouvelle version de produit"]

 B -- Non ou alternative --> D["Minimum > maximum: 400"]

```

## UC-066 — Gérer pièces requises

```mermaid

flowchart TD

 A["Gérer pièces requises"] --> B{"Produit existant, exigences valides ?"}

 B -- Oui --> C["Référentiel versionné"]

 B -- Non ou alternative --> D["Modification rétroactive checklist: interdite"]

```

## UC-067 — Modifier seuil

```mermaid

flowchart TD

 A["Modifier seuil"] --> B{"Admin habilité, valeurs cohérentes et justification ?"}

 B -- Oui --> C["Seuil versionné et audité"]

 B -- Non ou alternative --> D["Seuil négatif: 400"]

```

## UC-068 — Modifier paramètre

```mermaid

flowchart TD

 A["Modifier paramètre"] --> B{"Clé autorisée, valeur typée ?"}

 B -- Oui --> C["Paramètre versionné et audité"]

 B -- Non ou alternative --> D["Clé secret ou valeur invalide: 400"]

```

## UC-069 — Consulter audit

```mermaid

flowchart TD

 A["Consulter audit"] --> B{"Admin habilité ?"}

 B -- Oui --> C["Journal filtré et paginé sans secrets"]

 B -- Non ou alternative --> D["Non-admin: 403"]

```

## Création utilisateur avec restrictions RBAC — UC-062 / V013

```mermaid
flowchart TD
  A[Demande de création] --> B[Valider rôle, données et restrictions demandées]
  B --> C{Toutes les restrictions appartiennent au rôle et sont configurables ?}
  C -- Non --> X[Refus; aucun enregistrement conservé]
  C -- Oui --> D[Transaction AdminService.createUser]
  D --> E[Créer Person et User]
  E --> F[Insérer restrictions DENY et audit associé]
  F --> G[Écrire audit de création réussie]
  G --> H{Transaction validée ?}
  H -- Oui --> I[Compte créé; droits effectifs = rôle moins DENY]
  H -- Non --> J[Rollback Person, User, restrictions et audits]
```

Un changement de rôle supprime dans la même transaction les restrictions héritées de l'ancien rôle; les sessions sont révoquées. Aucun statut de permission ALLOW individuelle n'existe.