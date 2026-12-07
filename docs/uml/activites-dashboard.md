# Activités — Dashboard

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-060 — Consulter indicateurs

```mermaid

flowchart TD

 A["Consulter indicateurs"] --> B{"Périmètre autorisé ?"}

 B -- Oui --> C["Agrégats calculés sur données accessibles"]

 B -- Non ou alternative --> D["Conseiller: aucune donnée globale hors périmètre"]

```
