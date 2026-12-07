# PHASE 04 — Administration et habilitations

## Périmètre livré

L'API administrative est exposée sous `/api/v1/admin` et le frontend sous `/admin`. Le module comprend les comptes, la matrice de rôles/permissions, les habilitations financières, les paramètres système existants, l'audit en lecture seule, les indicateurs administratifs et les référentiels crédits/pièces (UC-065/UC-066). Les routes de lecture partagées `/api/v1/types-credits/**` sont accessibles à toute session authentifiée et servent les futurs parcours métier; elles ne retournent que les produits et exigences actifs.

UC-065 consulte et met à jour les produits existants avec version attendue, bornes validées et état actif; leur code reste immuable. Aucun endpoint de création n'est implémenté, car UC-065 ne le spécifie pas. UC-066 ajoute, modifie, réordonne et désactive les exigences par opérations ciblées et contrôle optimiste de version. Les documents ne sont jamais physiquement supprimés. Les snapshots des dossiers sont conservés sans mutation. Les modifications sont tracées dans `audit_logs`.

Décision validée pour le catalogue de démonstration : `annual_rate` est un pourcentage nominal annuel (`4.500000` = 4,50 %) stocké et manipulé en `BigDecimal`; les futures simulations calculeront le taux mensuel décimal par `annual_rate / 1200`. Cette convention n'établit aucune condition officielle Banque Populaire. D-12 est traité pour les valeurs de démonstration retenues; les conditions bancaires officielles restent à fournir.

Les migrations V001–V010 restent inchangées. V011 se trouve dans `db/demo-migration`, chargé uniquement par les profils `dev` et `test`; `prod` conserve uniquement `db/migration`. Elle initialise quatre produits `DEMO_*` et 16 pièces approuvées comme démonstration PFE. Le seed n'actualise aucune ligne existante; les exigences ne sont créées que pour les produits réellement insérés par cette migration. Il ne réactive rien et ne modifie aucun snapshot.

### Catalogue PFE approuvé

| Code | Libellé | Famille | Taux annuel (%) | Montants (MAD) | Durées (mois) | État / version |
|---|---|---|---:|---:|---:|---|
| `DEMO_IMMOBILIER` | Crédit immobilier démo | IMMOBILIER | 4.500000 | 100 000–5 000 000 | 60–300 | Actif / 1 |
| `DEMO_CONSO` | Crédit consommation démo | CONSOMMATION | 6.000000 | 5 000–200 000 | 6–84 | Actif / 1 |
| `DEMO_AUTO` | Crédit automobile démo | AUTO | 5.500000 | 10 000–800 000 | 12–84 | Actif / 1 |
| `DEMO_PRO` | Crédit professionnel démo | PROFESSIONNEL | 7.000000 | 10 000–2 000 000 | 12–120 | Actif / 1 |

Pièces initiales, ordre `display_order` à partir de zéro (`O` obligatoire, `F` facultative) :

| Produit | Exigences ordonnées |
|---|---|
| `DEMO_IMMOBILIER` | 0 O — Pièce d’identité; 1 O — Justificatif de revenus; 2 O — Justificatif du bien financé; 3 F — Compromis ou promesse de vente; 4 F — Justificatif d’apport |
| `DEMO_CONSO` | 0 O — Pièce d’identité; 1 O — Justificatif de revenus; 2 F — Relevés bancaires |
| `DEMO_AUTO` | 0 O — Pièce d’identité; 1 O — Justificatif de revenus; 2 O — Devis ou facture du véhicule; 3 F — Justificatif d’apport |
| `DEMO_PRO` | 0 O — Pièce d’identité du représentant; 1 O — Justificatifs financiers de l’activité; 2 O — Description du financement; 3 F — Devis ou factures liés au projet |

Ces valeurs et exigences sont des données de démonstration choisies par l'utilisateur; elles ne constituent pas une politique ni une offre bancaire officielle.

| Fonction | Permission | Comportement |
|---|---|---|
| Dashboard administratif | rôle ADMINISTRATEUR + UC-060 | Indicateurs des comptes et activité `ADMIN_*`; aucun KPI crédit |
| Lister/rechercher/créer un utilisateur | UC-062 | E-mail normalisé, rôle actif, mot de passe temporaire choisi par l'admin |
| Modifier/réinitialiser un utilisateur | UC-063 | Version optimiste, protection du dernier admin actif, révocation des sessions après reset ou changement rôle/état |
| Configurer les permissions | UC-064 | Catalogue actif depuis la base; UC-064 et UC-069 ne peuvent être retirées d'ADMINISTRATEUR |
| Modifier les habilitations | UC-067 | Devise MAD, bornes contrôlées, nouvelle ligne versionnée et auditée |
| Modifier les paramètres | UC-068 | Seulement les paramètres préexistants et non secrets; type contrôlé, aucune clé synthétique |
| Consulter l'audit | UC-069 | Filtres et pagination, lecture seule; détails libres non retournés |
| Gérer les types de crédits | rôle ADMINISTRATEUR + UC-065 | Consultation, recherche et filtres; modification versionnée, bornes selon V002, famille issue du cahier; code immuable; aucune création de produit définie |
| Gérer les pièces requises | rôle ADMINISTRATEUR + UC-066 | Ajout, édition, ordre et désactivation non destructive; version attendue; snapshots de dossiers inchangés |

## Mot de passe temporaire

La création et la réinitialisation exigent un mot de passe temporaire fourni par l'administrateur. Le hash est BCrypt; aucun mot de passe ni hash n'est retourné. `users.must_change_password` limite l'accès initial à UC-002 (déconnexion) et UC-006 (changement du mot de passe) jusqu'à la modification. V010 ajoute cette colonne; V001–V009 ne sont pas modifiées.

## Tests et limites

Les résultats de cette extension et l'état précis de SQL Server sont consignés dans `DEVELOPMENT-STATUS.md`. Les tests unitaires/web couvrent les validations de catalogue et l'accès par permission; le test d'intégration SQL vérifie versionnement et conservation des snapshots sur `credit360_test`. Aucun test SQL de cette extension n'a pu s'exécuter depuis le processus de l'agent, faute de variables d'environnement; aucune base n'a été touchée.

Une collision de vocabulaire demeure à surveiller : UC-060 est spécifiée comme permission de dashboard métier des quatre rôles. Le dashboard administratif réutilise cette permission avec un contrôle additionnel du rôle ADMINISTRATEUR, sans modifier le sens des indicateurs métier. Le listing utilisateur est actuellement autorisé par UC-062 (créer utilisateur), car le référentiel ne définit pas de permission distincte de consultation de la liste.

## Décisions ouvertes inchangées

D-03 reste ouvert. UC-032 reste inactive et non attribuée. Les règles d'octroi et les habilitations initiales de l'analyste ne sont pas modifiées.

## Restrictions individuelles — V013

La matrice du rôle est la seule source d'octroi. L'administrateur peut seulement retirer des permissions héritées pour un compte; aucune permission individuelle `ALLOW` n'est possible. Les permissions effectives sont recalculées côté serveur et les restrictions s'appliquent au prochain appel API, y compris avec un JWT déjà émis. Les routes de gestion exigent ADMINISTRATEUR + UC-063.

La création utilisateur comporte trois étapes dans l'interface : identité professionnelle, attribution du rôle, puis restrictions. Les permissions héritées sont chargées depuis l'API; les permissions non héritées et critiques ne sont pas configurables. Le panneau de gestion utilise une version optimiste et permet de restaurer une permission ou l'ensemble des permissions héritées. Les changements sont audités.

La transaction de création englobe `person`, `users`, `user_permissions` et les journaux de succès. En cas d'échec après flush, tous ces enregistrements doivent disparaître; la sonde de panne d'intégration est activable seulement sous `test`. Un changement de rôle supprime les restrictions dans la même transaction que la modification et la révocation des sessions. UC-064/UC-069 restent protégées pour ADMINISTRATEUR; UC-062/UC-063 le sont aussi pour le dernier administrateur actif.