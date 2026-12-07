# Activités — Decision

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-028 — Vérifier habilitation

```mermaid

flowchart TD

 A["Vérifier habilitation"] --> B{"Dossier accessible ?"}

 B -- Oui --> C["Autorise, rôle requis et motif retournés"]

 B -- Non ou alternative --> D["Montant au-dessus du plafond: autorise=false"]

```

## UC-029 — Valider crédit

```mermaid

flowchart TD

 A["Valider crédit"] --> B{"EN_ATTENTE_DECISION, analyse éligible, seuil et séparation respectés ?"}

 B -- Oui --> C["ACCEPTE, décision et conditions figées"]

 B -- Non ou alternative --> D["Plafond dépassé: 403; analyse périmée: 409"]

```

## UC-030 — Refuser crédit

```mermaid

flowchart TD

 A["Refuser crédit"] --> B{"EN_ATTENTE_DECISION, motif et habilitation ?"}

 B -- Oui --> C["REFUSE, décision historisée"]

 B -- Non ou alternative --> D["Motif absent: 400"]

```

## UC-031 — Ajourner crédit

```mermaid

flowchart TD

 A["Ajourner crédit"] --> B{"EN_ATTENTE_DECISION, motif et habilitation ?"}

 B -- Oui --> C["AJOURNE"]

 B -- Non ou alternative --> D["Motif absent: 400"]

```

## UC-032 — Reprendre ajournement

```mermaid

flowchart TD

 A["Reprendre ajournement"] --> B{"AJOURNE et permission ?"}

 B -- Oui --> C["EN_ANALYSE, nouvelle instruction requise"]

 B -- Non ou alternative --> D["REFUSE: 409"]

```

## UC-033 — Escalader décision

```mermaid

flowchart TD

 A["Escalader décision"] --> B{"EN_ATTENTE_DECISION et plafond insuffisant ?"}

 B -- Oui --> C["Reste EN_ATTENTE_DECISION, rôle cible notifié"]

 B -- Non ou alternative --> D["Aucun rôle supérieur habilité: 409"]

```
