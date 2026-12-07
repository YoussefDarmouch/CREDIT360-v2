# Activités — Document

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-034 — Préparer contrat

```mermaid

flowchart TD

 A["Préparer contrat"] --> B{"ACCEPTE et décision valide ?"}

 B -- Oui --> C["Contrat PDF versionné et empreinte enregistrée"]

 B -- Non ou alternative --> D["Dossier non accepté: 409"]

```
