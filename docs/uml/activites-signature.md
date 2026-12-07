# Activités — Signature

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-035 — Envoyer OTP

```mermaid

flowchart TD

 A["Envoyer OTP"] --> B{"ACCEPTE, contrat courant, acteur habilité pour signataire ?"}

 B -- Oui --> C["Challenge créé, 202 sans code dans réponse"]

 B -- Non ou alternative --> D["Renvoi trop rapide: 429"]

```

## UC-036 — Confirmer signature

```mermaid

flowchart TD

 A["Confirmer signature"] --> B{"Challenge valide lié au signataire et au contrat, identité vérifiée ?"}

 B -- Oui --> C["Signature unique; SIGNE si trois signatures valides"]

 B -- Non ou alternative --> D["OTP erroné: 400 et compteur incrémenté; expiré: 400"]

```
