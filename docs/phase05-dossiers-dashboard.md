# PHASE 05 — Dashboard conseiller et dossiers

## Périmètre livré

Cette tranche livre le dashboard conseiller, la création d'un brouillon à partir d'un client accessible et d'une simulation non rattachée compatible, la liste filtrable/paginée des dossiers, le détail, la modification financière du brouillon, la checklist documentaire figée, le dépôt/retrait/téléchargement privé des pièces et la soumission à l'analyse. L'analyse, la décision, la signature et le post-octroi restent hors périmètre. D-03 demeure ouvert et UC-032 inactif.

## Modèle de données réutilisé

Pas de migration additive. Les tables existantes sont utilisées :

- `credit_applications` : demande, état, données financières et snapshots du produit; `row_version` protège les mutations concurrentes.
- `application_requirements` : copie du catalogue documentaire actif au moment de la création.
- `credit_simulations` : calcul et conditions initiales liés au brouillon par `application_id`.
- `stored_files` et `submitted_documents` : métadonnées, empreinte SHA-256, stockage externe privé et rattachement à une exigence.
- `application_status_history`, `notifications` et `audit_logs` : transitions, notification d'analyse et traçabilité.

Les montants et taux sont transmis comme décimaux; `annual_rate` garde la convention de pourcentage nominal annuel déjà documentée. Une modification financière du brouillon détache l'ancienne simulation sans la réécrire, puis enregistre un nouveau calcul rattaché au dossier à partir des snapshots du produit. Les deux calculs restent consultables dans l'historique.

## Permissions et contrats

| Méthode | Endpoint | Permission | Résultat |
|---|---|---|---|
| GET | `/api/v1/dashboard` | CONSEILLER + UC-060 | Clients accessibles, dossiers par statut, cinq dossiers récemment mis à jour |
| POST | `/api/v1/dossiers` | C/R/M + UC-011 | `201`, brouillon `A_COMPLETER`, checklist figée, `Location` et `ETag` |
| GET | `/api/v1/dossiers` | C/A/R/M + UC-012 | Recherche `q`, statut, `page`, `size`; périmètre conseiller appliqué au serveur |
| GET | `/api/v1/dossiers/{reference}` | C/A/R/M + UC-013 | Détail et checklist; conseiller tiers: `403` |
| PATCH | `/api/v1/dossiers/{reference}` | C/R/M + UC-014 | Mise à jour financière du brouillon, `If-Match` requis |
| POST multipart | `/api/v1/dossiers/{reference}/pieces?requirementId=…` | C/R/M + UC-015 | Pièce vérifiée, `If-Match` requis |
| DELETE | `/api/v1/dossiers/{reference}/pieces/{id}` | C/R/M + UC-016 | Retrait logique, `If-Match` requis |
| GET | `/api/v1/dossiers/{reference}/pieces/{id}/contenu` | C/A/R/M + UC-017 | Téléchargement authentifié en pièce jointe |
| POST | `/api/v1/dossiers/{reference}/soumettre` | C/R/M + UC-018 | Transition `A_COMPLETER` vers `EN_ANALYSE`, `If-Match` requis |

Les règles de rôles et droits par défaut restent celles des documents de référence; les DENY individuels V013 sont appliqués à chaque requête par l'autorisation serveur. Les contrôles Angular ne remplacent pas ces contrôles.

## Règles de dépôt et transitions

Les seuls formats admis sont PDF, JPG/JPEG et PNG avec correspondance entre extension et signature binaire. Le plafond est 5 Mio. Le nom de stockage est un UUID opaque; le chemin local n'est jamais retourné par l'API. Les métadonnées portent SHA-256 et l'intégrité est vérifiée au téléchargement. Une pièce est retirée logiquement. Une soumission exige `A_COMPLETER` et toutes les exigences obligatoires présentes; sinon le serveur renvoie `409` et garde le statut. Toute mutation est transactionnelle, versionnée, auditée et contrôlée par état.

Le stockage configuré par `CREDIT360_FILE_STORAGE_PATH` est local et privé. La vérification actuelle contrôle le format déclaré par les octets de signature et l'extension; aucun antivirus ou service de quarantaine externe n'est raccordé.

## Écrans

- `/home/conseiller` : indicateurs SQL réels sur les clients et dossiers accessibles, activité récente et état vide.
- `/dossiers` : recherche, filtre d'état et pagination.
- `/dossiers/nouveau` : choix d'un client et d'une simulation enregistrée, non liée, dont le produit est encore actif et les paramètres dans les bornes courantes.
- `/dossiers/{reference}` : détail, limites figées, version, checklist, dépôt/retrait/téléchargement; édition financière du brouillon et soumission selon les permissions effectives.

## Validation

Tests ajoutés : `DossierIntegrationTest` (SQL Server, garde `DB_NAME() = credit360_test`, API/permissions, brouillon, checklist, version, fichiers, soumission) et `UploadContentValidatorTest`; tests Angular DOM/API dans `dossiers-pages.spec.ts`. L'exécution SQL Server de cette tranche reste à confirmer avec les variables `CREDIT360_TEST_*` de l'utilisateur.
