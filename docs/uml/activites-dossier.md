# Activités — Dossier

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-011 — Créer brouillon

```mermaid

flowchart TD

 A["Créer brouillon"] --> B{"Client accessible et produit actif ?"}

 B -- Oui --> C["Dossier A_COMPLETER avec checklist figée"]

 B -- Non ou alternative --> D["Produit inactif: 409"]

```

## UC-012 — Lister dossiers

```mermaid

flowchart TD

 A["Lister dossiers"] --> B{"Utilisateur authentifié ?"}

 B -- Oui --> C["Liste filtrée par périmètre"]

 B -- Non ou alternative --> D["Conseiller ne voit aucun dossier tiers"]

```

## UC-013 — Consulter dossier

```mermaid

flowchart TD

 A["Consulter dossier"] --> B{"Dossier accessible ?"}

 B -- Oui --> C["Détail et actions autorisées"]

 B -- Non ou alternative --> D["Dossier tiers conseiller: 403"]

```

## UC-014 — Modifier brouillon

```mermaid

flowchart TD

 A["Modifier brouillon"] --> B{"A_COMPLETER et version valide ?"}

 B -- Oui --> C["Données mises à jour, simulation précédente invalidée si nécessaire"]

 B -- Non ou alternative --> D["EN_ANALYSE: 409"]

```

## UC-018 — Soumettre dossier

```mermaid

flowchart TD

 A["Soumettre dossier"] --> B{"A_COMPLETER, toutes pièces obligatoires valides ?"}

 B -- Oui --> C["EN_ANALYSE et notification file analyse"]

 B -- Non ou alternative --> D["Pièce manquante: 409, reste A_COMPLETER"]

```

## UC-019 — Annuler brouillon

```mermaid

flowchart TD

 A["Annuler brouillon"] --> B{"A_COMPLETER et motif renseigné ?"}

 B -- Oui --> C["ANNULE"]

 B -- Non ou alternative --> D["EN_ANALYSE: 409"]

```
