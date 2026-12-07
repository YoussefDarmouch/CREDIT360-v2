# Activités — Analyse

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-020 — Voir file analyse

```mermaid

flowchart TD

 A["Voir file analyse"] --> B{"Permission ANALYSE_LIRE ?"}

 B -- Oui --> C["Dossiers EN_ANALYSE non affectés"]

 B -- Non ou alternative --> D["Conseiller: 403"]

```

## UC-021 — Prendre en charge

```mermaid

flowchart TD

 A["Prendre en charge"] --> B{"EN_ANALYSE sans affectation ?"}

 B -- Oui --> C["EN_COURS, analyste affecté"]

 B -- Non ou alternative --> D["Deux prises simultanées: une réussite, autre 409"]

```

## UC-022 — Libérer dossier

```mermaid

flowchart TD

 A["Libérer dossier"] --> B{"EN_COURS et analyste affecté ou superviseur habilité ?"}

 B -- Oui --> C["EN_ANALYSE, affectation retirée"]

 B -- Non ou alternative --> D["Analyste non affecté: 403"]

```

## UC-023 — Enregistrer analyse

```mermaid

flowchart TD

 A["Enregistrer analyse"] --> B{"EN_COURS, analyste affecté ?"}

 B -- Oui --> C["Calcul financier et observations enregistrés"]

 B -- Non ou alternative --> D["Analyse par utilisateur non affecté: 403"]

```

## UC-024 — Terminer analyse

```mermaid

flowchart TD

 A["Terminer analyse"] --> B{"EN_COURS et analyse complète ?"}

 B -- Oui --> C["Analyse figée, EN_ATTENTE_DECISION"]

 B -- Non ou alternative --> D["Données manquantes: 409"]

```
