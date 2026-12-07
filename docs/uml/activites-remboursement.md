# Activités — Remboursement

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-040 — Enregistrer paiement simulé

```mermaid

flowchart TD

 A["Enregistrer paiement simulé"] --> B{"Mode démo, crédit actif, montant positif et référence unique ?"}

 B -- Oui --> C["Paiement affecté; soldes recalculés atomiquement"]

 B -- Non ou alternative --> D["Référence réutilisée avec contenu différent: 409"]

```
