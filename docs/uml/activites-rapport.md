# Activités — Rapport

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-061 — Exporter rapport

```mermaid

flowchart TD

 A["Exporter rapport"] --> B{"Filtres valides et permission export ?"}

 B -- Oui --> C["Fichier filtré et audit export"]

 B -- Non ou alternative --> D["Filtre agence/périmètre non autorisé: 403"]

```
