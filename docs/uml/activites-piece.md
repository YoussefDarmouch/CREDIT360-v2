# Activités — Piece

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-015 — Déposer pièce

```mermaid

flowchart TD

 A["Déposer pièce"] --> B{"A_COMPLETER ou COMPLEMENT_REQUIS, exigence applicable ?"}

 B -- Oui --> C["Pièce privée déposée et checklist recalculée"]

 B -- Non ou alternative --> D["Fichier >5 Mio: 413; signature fichier invalide: 400"]

```

## UC-016 — Retirer pièce

```mermaid

flowchart TD

 A["Retirer pièce"] --> B{"Pièce appartenant au dossier modifiable ?"}

 B -- Oui --> C["Pièce marquée retirée"]

 B -- Non ou alternative --> D["Pièce d’un autre dossier: 404; dossier accepté: 409"]

```

## UC-017 — Télécharger pièce

```mermaid

flowchart TD

 A["Télécharger pièce"] --> B{"Accès dossier et pièce associée ?"}

 B -- Oui --> C["Flux privé sans chemin disque exposé"]

 B -- Non ou alternative --> D["Pièce tierce: 404"]

```
