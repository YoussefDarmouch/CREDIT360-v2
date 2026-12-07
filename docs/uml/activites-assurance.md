# Activités — Assurance

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-054 — Proposer assurance

```mermaid

flowchart TD

 A["Proposer assurance"] --> B{"Dossier accessible, produit assurance configuré ?"}

 B -- Oui --> C["PROPOSEE avec prime calculée"]

 B -- Non ou alternative --> D["Taux prime absent: 409"]

```

## UC-055 — Souscrire assurance

```mermaid

flowchart TD

 A["Souscrire assurance"] --> B{"PROPOSEE et consentement documenté ?"}

 B -- Oui --> C["SOUSCRITE"]

 B -- Non ou alternative --> D["Consentement manquant: 409"]

```

## UC-056 — Activer assurance

```mermaid

flowchart TD

 A["Activer assurance"] --> B{"SOUSCRITE, crédit mis en place ?"}

 B -- Oui --> C["ACTIVE, date effet enregistrée"]

 B -- Non ou alternative --> D["Crédit absent: 409"]

```

## UC-057 — Résilier assurance

```mermaid

flowchart TD

 A["Résilier assurance"] --> B{"ACTIVE et motif ?"}

 B -- Oui --> C["RESILIEE"]

 B -- Non ou alternative --> D["PROPOSEE: 409"]

```
