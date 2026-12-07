# Activités — Complement

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-025 — Demander complément

```mermaid

flowchart TD

 A["Demander complément"] --> B{"EN_COURS ou EN_ATTENTE_DECISION, motif ?"}

 B -- Oui --> C["COMPLEMENT_REQUIS, analyse invalidée"]

 B -- Non ou alternative --> D["Motif absent: 400"]

```

## UC-026 — Répondre complément

```mermaid

flowchart TD

 A["Répondre complément"] --> B{"Complément EN_ATTENTE, dossier accessible ?"}

 B -- Oui --> C["Complément REPONDU, dossier reste COMPLEMENT_REQUIS"]

 B -- Non ou alternative --> D["Complément clôturé: 409"]

```

## UC-027 — Clôturer complément

```mermaid

flowchart TD

 A["Clôturer complément"] --> B{"Complément REPONDU, réponse vérifiée ?"}

 B -- Oui --> C["CLOTURE; si tous clos retour EN_ANALYSE sans affectation"]

 B -- Non ou alternative --> D["Complément EN_ATTENTE: 409"]

```
