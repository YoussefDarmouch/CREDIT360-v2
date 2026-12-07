# Activités — Impaye

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-042 — Détecter retards

```mermaid

flowchart TD

 A["Détecter retards"] --> B{"Échéance non réglée et date de référence ?"}

 B -- Oui --> C["Alerte unique par épisode, niveau recalculé"]

 B -- Non ou alternative --> D["Paiement intégral: aucune nouvelle alerte, régularisation si ouverte"]

```

## UC-043 — Consulter impayés

```mermaid

flowchart TD

 A["Consulter impayés"] --> B{"Périmètre autorisé ?"}

 B -- Oui --> C["Liste et jours de retard"]

 B -- Non ou alternative --> D["Alerte hors périmètre exclue"]

```

## UC-044 — Enregistrer action recouvrement

```mermaid

flowchart TD

 A["Enregistrer action recouvrement"] --> B{"Alerte ouverte, action autorisée, motif ?"}

 B -- Oui --> C["Action historisée; PDF brouillon si mise en demeure"]

 B -- Non ou alternative --> D["Alerte régularisée: 409"]

```
