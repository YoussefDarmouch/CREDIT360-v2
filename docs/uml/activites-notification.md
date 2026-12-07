# Activités — Notification

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-058 — Lister notifications

```mermaid

flowchart TD

 A["Lister notifications"] --> B{"Session valide ?"}

 B -- Oui --> C["Notifications du destinataire uniquement"]

 B -- Non ou alternative --> D["Notification tierce exclue"]

```

## UC-059 — Marquer notification lue

```mermaid

flowchart TD

 A["Marquer notification lue"] --> B{"Destinataire authentifié ?"}

 B -- Oui --> C["lue=true, opération idempotente"]

 B -- Non ou alternative --> D["Notification tierce: 403"]

```
