# Activités — Recharge

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-045 — Simuler recharge

```mermaid

flowchart TD

 A["Simuler recharge"] --> B{"Crédit actif accessible et montant valide ?"}

 B -- Oui --> C["Solde net calculé à partir des données serveur"]

 B -- Non ou alternative --> D["Solde net négatif: 422, aucune demande"]

```

## UC-046 — Demander recharge

```mermaid

flowchart TD

 A["Demander recharge"] --> B{"Simulation valide et crédit actif ?"}

 B -- Oui --> C["Demande EN_ATTENTE et nouveau dossier lié"]

 B -- Non ou alternative --> D["Demande ouverte déjà existante: 409"]

```

## UC-047 — Valider recharge

```mermaid

flowchart TD

 A["Valider recharge"] --> B{"Nouveau dossier signé, solde ancien crédit confirmé, habilitation ?"}

 B -- Oui --> C["VALIDEE, prête à mise en place dédiée"]

 B -- Non ou alternative --> D["Solde ancien crédit modifié: 409, recalcul requis"]

```

## UC-048 — Refuser recharge

```mermaid

flowchart TD

 A["Refuser recharge"] --> B{"EN_ATTENTE, motif, acteur distinct ?"}

 B -- Oui --> C["REFUSEE"]

 B -- Non ou alternative --> D["Déjà validée: 409"]

```

## UC-049 — Exécuter recharge simulée

```mermaid

flowchart TD

 A["Exécuter recharge simulée"] --> B{"VALIDEE et conditions inchangées, mode démo ?"}

 B -- Oui --> C["EXECUTEE, ancien crédit soldé et nouveau créé atomiquement"]

 B -- Non ou alternative --> D["Échec simulation: rollback; pas de double financement"]

```
