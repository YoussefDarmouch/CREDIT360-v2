# Activités — Client

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-007 — Créer client

```mermaid

flowchart TD

 A["Créer client"] --> B{"Identité valide et CIN non existante ?"}

 B -- Oui --> C["Client créé"]

 B -- Non ou alternative --> D["CIN déjà utilisée: 409; aucun doublon"]

```

## UC-008 — Rechercher client

```mermaid

flowchart TD

 A["Rechercher client"] --> B{"Recherche autorisée dans le périmètre ?"}

 B -- Oui --> C["Résultats filtrés et paginés"]

 B -- Non ou alternative --> D["Client hors périmètre: absent des résultats"]

```

## UC-009 — Modifier client

```mermaid

flowchart TD

 A["Modifier client"] --> B{"Client accessible et version correcte ?"}

 B -- Oui --> C["Coordonnées mises à jour sans altérer snapshots"]

 B -- Non ou alternative --> D["Version obsolète: 409"]

```

### Contrôles livrés

- UC-007: le serveur attribue le créateur depuis le JWT, normalise la CIN, puis s'appuie sur l'unicité SQL V002; une course concurrente est traduite en conflit 409 et ne crée pas de doublon.
- UC-008: le conseiller lit ses créations et les clients liés à ses demandes; les autres rôles ayant UC-008 voient le répertoire partagé. Le filtre précède pagination; la fiche hors périmètre et absente renvoient toutes deux 404.
- UC-009: verrou transactionnel et comparaison `If-Match`/ROWVERSION; seuls les contacts autorisés sont changés, puis l'action est auditée sans détails personnels.

## Extension V014 — fiche Client

- UC-007 valide la date de naissance (non future), les codes de situation, ville/pays obligatoires, dépendants >= 0, et le caractère conditionnel de la profession détaillée. Les anciens dossiers restent compatibles: aucun nouvel attribut historique n'est rempli automatiquement.
- UC-009 peut modifier les contacts, ville/pays, situations, dépendants et profession tout en conservant If-Match/ROWVERSION. Identité/CIN/date connue restent protégées; une date historique absente peut être complétée et cette action est auditée. Les tests couvrent ce chemin.
