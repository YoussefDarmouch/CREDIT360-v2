# Activités — Simulation

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-010 — Simuler crédit

```mermaid

flowchart TD

 A["Choisir produit actif et saisir paramètres"] --> B{"UC-010 et données valides ?"}
 B -- Non --> X["Refus 403/400, aucune simulation écrite"]
 B -- Oui --> C{"Client associé ?"}
 C -- Oui --> D{"UC-008 et client accessible ?"}
 D -- Non --> X
 D -- Oui --> E["Lire seuil et taux depuis SQL Server"]
 C -- Non --> E
 E --> F["Calculer mensualité, coût et ratio avec BigDecimal"]
 F --> G["Comparer ratio exact au seuil inclusif"]
 G --> H["Enregistrer entrées, snapshots, résultat et audit"]
 H --> I["Retourner résultat indicatif; aucun dossier créé"]

```
