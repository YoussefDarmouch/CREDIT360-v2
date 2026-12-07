# Activités — Auth

Les contrôles de rôle, périmètre, état et saisie précèdent toute mutation.

## UC-001 — Connexion

```mermaid

flowchart TD

 A["Connexion"] --> B{"Compte actif et identifiants valides ?"}

 B -- Oui --> C["Session créée et rôle retourné"]

 B -- Non ou alternative --> D["Identifiants invalides ou compte inactif: 401, aucune session"]

```

## UC-002 — Déconnexion

```mermaid

flowchart TD

 A["Déconnexion"] --> B{"Session valide ?"}

 B -- Oui --> C["Session révoquée"]

 B -- Non ou alternative --> D["Session déjà révoquée: 401; aucune nouvelle session"]

```

## UC-003 — Demander reset

```mermaid

flowchart TD

 A["Demander reset"] --> B{"Adresse syntaxiquement valide ?"}

 B -- Oui --> C["202 générique; jeton haché si compte actif"]

 B -- Non ou alternative --> D["Adresse inconnue: même 202, aucun jeton créé"]

```

## UC-004 — Réinitialiser mot de passe

```mermaid

flowchart TD

 A["Réinitialiser mot de passe"] --> B{"Jeton valide non consommé et mot de passe conforme ?"}

 B -- Oui --> C["Mot de passe changé, jeton consommé et sessions révoquées"]

 B -- Non ou alternative --> D["Jeton expiré ou utilisé: 400, aucun changement"]

```

## UC-005 — Consulter profil

```mermaid

flowchart TD

 A["Consulter profil"] --> B{"Session valide ?"}

 B -- Oui --> C["Profil personnel sans secret"]

 B -- Non ou alternative --> D["Session invalide: 401"]

```

## UC-006 — Changer mot de passe

```mermaid

flowchart TD

 A["Changer mot de passe"] --> B{"Ancien mot de passe valide et nouveau conforme ?"}

 B -- Oui --> C["Mot de passe changé, sessions révoquées"]

 B -- Non ou alternative --> D["Ancien mot de passe incorrect: 400"]

```
