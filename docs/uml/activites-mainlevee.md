# Activités — Mainlevee

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-050 — Demander mainlevée

```mermaid

flowchart TD

 A["Demander mainlevée"] --> B{"Crédit SOLDE, garantie active ?"}

 B -- Oui --> C["EN_ATTENTE"]

 B -- Non ou alternative --> D["Crédit actif: 409"]

```

## UC-051 — Valider mainlevée

```mermaid

flowchart TD

 A["Valider mainlevée"] --> B{"EN_ATTENTE et acteur distinct du demandeur ?"}

 B -- Oui --> C["VALIDEE"]

 B -- Non ou alternative --> D["Demande propre: 403"]

```

## UC-052 — Refuser mainlevée

```mermaid

flowchart TD

 A["Refuser mainlevée"] --> B{"EN_ATTENTE, motif et acteur distinct ?"}

 B -- Oui --> C["REFUSEE"]

 B -- Non ou alternative --> D["Motif absent: 400"]

```

## UC-053 — Délivrer mainlevée

```mermaid

flowchart TD

 A["Délivrer mainlevée"] --> B{"VALIDEE et certificat disponible ou générable ?"}

 B -- Oui --> C["DELIVREE et garantie LIBEREE"]

 B -- Non ou alternative --> D["Génération PDF échoue: pas de DELIVREE"]

```
