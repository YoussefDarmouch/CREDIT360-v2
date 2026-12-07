# Stratégie QA et critères de livraison
Les fichiers .feature sont des scénarios BDD de conception, non des tests exécutés. Implémenter les steps ou des tests équivalents en JUnit/MockMvc/Spring Security Test et Angular TestBed avec Karma/Jasmine ; Playwright est réservé à la phase E2E. Les tests backend d’intégration se connectent à une instance SQL Server existante dédiée, sur la base `credit360_test`; aucun conteneur, H2 ou remplacement par une autre base n’est autorisé. Vérifier explicitement l’URL effective pour interdire l’exécution sur `credit360_db`. Utiliser une horloge contrôlée et fixtures fictives. Chaque UC possède un nominal et un alternatif; chaque action protégée a un test d'accès interdit. Les tests doivent vérifier réponse, état DB, absence de mutations interdites, audit et notification attendus. Les tests de concurrence emploient transactions distinctes et synchronisation contrôlée, jamais sleep aléatoire.

## Cas transverses critiques à implémenter
| ID | Cas | Attendu |
|---|---|---|
| TX-01 | Analyste 499999,99 / 500000 / 500000,01 MAD | Autorisé / autorisé / escalade (si autres conditions réunies) |
| TX-02 | Responsable 1999999,99 / 2000000 / 2000000,01 | Autorisé / autorisé / escalade |
| TX-03 | Endettement 44,99 / 45 / 45,01 % | Eligible / eligible / non eligible |
| TX-04 | P=120000,n=120,taux=0,revenu=5000,charges=500 | M=1000, ratio=30%, coût total=120000 |
| TX-05 | Fichier 5 Mio, +1 octet, MIME falsifié | Taille admissible / 413 / 400 |
| TX-06 | Deux prises en charge simultanées | Une affectation, une réussite et un conflit |
| TX-07 | OTP expiré, réutilisé, mauvais signataire ou ancien contrat | Aucun nouveau consentement |
| TX-08 | Deux demandes de déblocage/rejeu | Une opération, un crédit, un échéancier |
| TX-09 | Timeout externe | A_RECONCILIER, aucune fausse confirmation |
| TX-10 | Paiement partiel, référence dupliquée, affectation autre crédit | Solde exact, aucun doublon, refus incohérence |
| TX-11 | Retard 29/30/59/60/89/90 jours | Aucun niveau/1/1/2/2/3 |
| TX-12 | Conseiller appelle API, URL Angular et export d'un tiers | Accès interdit, données absentes |
| TX-13 | Échec DB après transition avant audit | Rollback complet |
| TX-14 | Modification référentiel après soumission | Checklist historique stable |
| TX-15 | Reset concurrent, expiration, compte inconnu | Un seul usage, refus expiré, réponse générique |
| TX-16 | Recharge solde modifié avant exécution | 409, aucun double financement |
| TX-17 | Mainlevée crédit non soldé, auto-validation, PDF en échec | Refus, refus, pas de délivrance |
| TX-18 | Contrat changé après signatures | Signatures anciennes inutilisables |
| TX-19 | Admin désactive dernier admin / tente auto-élévation | Refus et audit sécurité |
| TX-20 | Désactivation utilisateur/session révoquée | Accès ultérieur 401 |

## Parcours E2E
E2E-01 : conseiller crée client et dossier, simule, dépose et soumet; analyste prend en charge, analyse, valide sous plafond; trois signataires distincts valident; déblocage simulé confirmé; échéances créées; paiement puis clôture. E2E-02 : dossier incomplet puis complément, refus et contrôle droits. E2E-03 : dépassement plafond, escalade et décision responsable. E2E-04 : retard, paiement partiel, régularisation, mainlevée. E2E-05 : recharge avec solde modifié et rejeu. E2E-06 : admin change seuil et vérifie session/permissions; conseiller ne voit pas agrégats globaux.

## Gates CI
Compilation backend, tests unitaires/intégration/sécurité et migrations sur une base SQL Server de test vierge puis mise à niveau; lint/build Angular, tests UI et E2E; analyse dépendances et secrets; rapport des scénarios couverts et non couverts. Zéro échec critique, aucun test ignoré sans justification. Les scénarios de ce dossier ne prouvent pas que l'application fonctionne. Les tests ne créent ni ne suppriment une base ; la préparation de `credit360_test` est une opération d’administration distincte.

## PHASE 05.2 — Scénarios clients

Les UC-007/008/009 sont implémentés; scénarios de service, sécurité, API, persistance et DOM ajoutés sous `backend/src/test/.../modules/client` et `frontend/src/app/features/clients/client-page.component.spec.ts`. Les tests SQL Server exigent les comptes de `credit360_test`; les tests unitaires, sécurité web et rendu Angular ne requièrent pas la base.

### Authentification JWT — signature altérée

Le test négatif d'`AuthenticationFlowIntegrationTest` corrompt maintenant un bit des octets de signature HMAC et vérifie le rejet par `JwtDecoder` avant l'appel HTTP protégé (401). Ne pas altérer le seul dernier caractère Base64url: les bits de bourrage peuvent changer sans changer la signature décodée. L'intégration réelle exige `credit360_test`; le contrôle unitaire du décodeur s'exécute sans SQL Server.

## Couverture de validation — Bloc 4

Tests unitaires sans base : formule d'annuité avec taux annuel divisé par 1200, taux nul, génération PDF, boîte OTP chiffrée/one-shot/expirante, absence de composant code dans le DTO et, sous Windows, interopérabilité PowerShell. Tests Angular DOM : rendu crédit et échéancier depuis les réponses HTTP, saisie OTP client et confirmation API. Un scénario SQL Server dans `DossierIntegrationTest` vérifie que l'API ne renvoie pas de code et couvre le parcours accepté → contrat/hachage → trois identités OTP → mise en place simulée/idempotente → échéancier et total du principal; un autre vérifie qu'une habilitation hors de sa période ne produit pas le rôle affiché comme requis. Les tests SQL Server doivent être rejoués sur `credit360_test`. Restent également à vérifier : V017, challenge expiré/consommé/trop de tentatives, invalidation des signatures après nouvelle version, refus de mise en place avant trois signatures, rollback et périmètre d'accès.

## V020 et séparation stricte des rôles
Les tests de sécurité vérifient les refus de création/modification client par RESPONSABLE, les refus de simulation par ANALYSTE/RESPONSABLE, les refus de mutation commerciale par ANALYSTE/RESPONSABLE/ADMINISTRATEUR, et l'accès Analyste en lecture assurance sans mutation. Les tests contrôlent aussi que le CONSEILLER peut lire les options nécessaires à la simulation de recharge mais ne peut pas créer une demande, et les lectures de certificats par rôle. Les tests SQL Server vérifient l'unicité et les grants des UC-071/072, les grants retirés, l'inactivité UC-031/032 et l'absence de mutation des DENY. Les tests SQL Server de migration exigent V020 et doivent être exécutés sur `credit360_test`.

### Garanties et radiation externe — V021

Les scénarios automatisés vérifient : création transactionnelle des propositions avec le dossier; types limités à HYPOTHEQUE/GAGE; historique des évaluations; rattachement du montant exigé à une décision de validation créée par un acteur dont l'habilitation couvre ce montant; refus de confirmation par un autre rôle; blocage de mise en place tant que la preuve de constitution manque; rattachement unique au crédit; génération idempotente d'un suivi par garantie à la clôture; absence d'auto-validation; suivi de radiation externe uniquement après délivrance. Les tests de migration/contraintes et de workflow SQL Server s'exécutent exclusivement sur `credit360_test`. Les tests Angular couvrent le rendu des garanties API et la visibilité des actions selon le rôle.