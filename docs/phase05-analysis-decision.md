# Bloc 3 — Analyse et décision

## Portée

Le Bloc 3 réutilise les tables V003–V004 (`credit_applications`, `application_analyses`, `application_complements`, `complement_requirements`, `application_decisions`, `application_status_history`, `notifications`) et les habilitations MAD de V001. Aucune table métier n'est ajoutée. V016 modifie seulement la contrainte des statuts et rend UC-031/UC-032 indisponibles conformément à la décision fonctionnelle.

## Workflows implémentés

| Étape | État et action | Contrôle principal |
|---|---|---|
| File | `EN_ANALYSE` non affecté | File paginée et recherche serveur; UC-020 |
| Prise en charge | `EN_ANALYSE` → `EN_COURS` | Verrouillage du dossier, ROWVERSION, une affectation; UC-021 |
| Analyse | Révisions immuables des calculs | Calcul partagé avec le simulateur, paramètre `MAX_DEBT_RATIO_PERCENT`, observations; UC-023 |
| Fin d'analyse | `EN_COURS` → `EN_ATTENTE_DECISION` | Analyse terminée obligatoire; historique, audit et notification; UC-024 |
| Complément | `EN_COURS` ou `EN_ATTENTE_DECISION` → `COMPLEMENT_REQUIS` | Exigences limitées à la checklist du dossier; analyse précédente invalidée; UC-025 |
| Réponse | Le conseiller transmet le texte et les pièces par les endpoints protégés existants | Périmètre propriétaire; UC-026 |
| Clôture | Dernier complément vérifié → `EN_ANALYSE`, dossier libéré | Affectation/état recontrôlés, historique, audit et notification; UC-027 |
| Décision | `EN_ATTENTE_DECISION` → `ACCEPTE` ou `REFUSE` | Analyse terminée et éligible pour validation, habilitation actuelle, conditions dans les bornes du snapshot et montant accordé ≤ demandé; UC-029/030 |
| Escalade | Reste `EN_ATTENTE_DECISION` | Plus petit rôle supérieur actif couvrant le montant; notification aux destinataires effectifs UC-029; audit et historique; UC-033 |

Les actions analyste de modification, complément, clôture et décision contrôlent l'affectation au serveur. Responsable et administrateur peuvent superviser selon leurs permissions effectives. Le conseiller ne voit et ne modifie que ses dossiers. Les documents restent accessibles par l'endpoint de téléchargement authentifié UC-017.

## Calculs et décisions

Le taux est le taux nominal annuel du snapshot (`annual_rate` en pourcentage); le calcul mensuel conserve la convention existante `annual_rate / 1200` du calculateur de simulation. Les montants restent en MAD et `BigDecimal`. L'éligibilité est recalculée par le même `CreditSimulationCalculator` à partir du paramètre administrable `MAX_DEBT_RATIO_PERCENT`; aucun nouveau taux, frais ni seuil n'est introduit.

La capacité de remboursement exposée à l'analyse correspond au revenu mensuel multiplié par le seuil configuré, moins les charges mensuelles, avec plancher à zéro. C'est un indicateur calculé, distinct d'une règle d'octroi indépendante. Les décisions enregistrent le montant d'habilitation et la devise MAD comme snapshot.

Le demandeur ne peut pas valider son propre dossier. Un analyste ne peut agir que sur un dossier qui lui est affecté. Les contrôles utilisent les habilitations financières actives au moment de la décision et les verrous transactionnels; une modification de seuil ne modifie pas les snapshots déjà enregistrés.

## V016 et décision D-03

L'utilisateur a validé l'ajout de `EN_ATTENTE_DECISION` à la contrainte `CK_credit_applications_status`, état requis pour la fin d'analyse, la validation, le refus et l'escalade. `AJOURNE` reste absent. UC-031 (ajournement) et UC-032 (reprise) restent désactivés et non exposés. D-03 reste ouverte; aucune règle de reprise ou d'acteur n'est déduite.

V016 est additive. V001–V015 ne sont pas modifiées. Avant de promouvoir la migration hors test, vérifier son état Flyway sur `credit360_test`, puis obtenir l'autorisation humaine prévue pour l'environnement de développement. Ne pas exécuter V016 sur `credit360_db` dans le cadre du Bloc 3.

## API et interface

Les endpoints sont documentés dans [05-api.md](05-api.md). Les routes `/analyses/a-traiter`, `/analyses/mes-dossiers`, `/analyses/decisions` et `/analyses/dossier/:reference` utilisent les permissions effectives; le layout partagé expose les liens selon les mêmes permissions. Les vues distinguent chargement, erreur et liste vide. Les réponses et mutations reposent sur les API, sans données de dossier simulées.

## Couverture des tests

Les scénarios d'intégration ajoutés à `DossierIntegrationTest` couvrent la file et la prise en charge, l'affectation unique, le calcul d'analyse et la transition en attente de décision, la demande/réponse/clôture du complément, les habilitations et l'escalade, le refus d'une analyse inéligible et l'interdiction d'auto-validation. `SchemaMigrationIntegrationTest` vérifie V016 et l'absence d'`AJOURNE`. Le test Angular de routing vérifie le dashboard alimenté par la réponse API et l'accès à la file.

Exécution SQL Server requise exclusivement avec le profil `test` ciblant `credit360_test`. Les variables de connexion étaient absentes du processus lors de cette livraison; les tests d'intégration SQL, l'application réelle de V016, la validation Flyway et Hibernate sur SQL Server restent à exécuter localement.

Les notifications de soumission, complément, réponse, clôture, décision et escalade sont consultables par UC-058 et marquables comme lues par UC-059. Les résultats sont toujours filtrés par le destinataire authentifié; aucun envoi SMTP n'est ajouté. Le panneau est intégré au header métier et reçoit les données depuis `/api/v1/notifications`.
