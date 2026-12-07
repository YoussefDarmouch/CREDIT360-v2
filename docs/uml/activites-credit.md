# Activités — Credit

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-037 — Mettre en place

```mermaid

flowchart TD

 A["Mettre en place"] --> B{"SIGNE, trois signatures courantes et clé idempotence ?"}

 B -- Oui --> C["Opération enregistrée; MIS_EN_PLACE seulement après confirmation"]

 B -- Non ou alternative --> D["Signature manquante: 409; rejeu même clé: même opération"]

```

## UC-038 — Consulter crédits

```mermaid

flowchart TD

 A["Consulter crédits"] --> B{"Périmètre autorisé ?"}

 B -- Oui --> C["Liste des crédits et soldes"]

 B -- Non ou alternative --> D["Crédit hors périmètre exclu"]

```

## UC-039 — Consulter échéancier

```mermaid

flowchart TD

 A["Consulter échéancier"] --> B{"Crédit accessible ?"}

 B -- Oui --> C["Échéancier et montants restant dus"]

 B -- Non ou alternative --> D["Crédit tiers conseiller: 403"]

```

## UC-041 — Clôturer crédit

```mermaid

flowchart TD

 A["Clôturer crédit"] --> B{"Toutes obligations réglées, aucune opération en attente ?"}

 B -- Oui --> C["Crédit SOLDE, dossier SOLDE"]

 B -- Non ou alternative --> D["Solde restant >0: 409"]

```
