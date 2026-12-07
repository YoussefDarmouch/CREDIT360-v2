# Vision, périmètre et règles métier
## Référence
Référence métier prioritaire : [CAHIER_DES_CHARGES_CONCEPTION_BDD.md](CAHIER_DES_CHARGES_CONCEPTION_BDD.md). Ordre applicable : (1) cahier des charges, (2) décisions explicitement validées par l'utilisateur, (3) conception V2 pour détailler les éléments cohérents sans remplacer les règles prioritaires, (4) AGENTS.md pour le processus de développement. Le cahier est conservé sans modification. Les règles ci-dessous marquées S proviennent du cahier; les propositions V2 marquées P ne peuvent pas les modifier. Les décisions et contradictions ouvertes sont listées ci-dessous et ne sont pas arbitrées par le code.

## Décision de priorité validée
L'utilisateur a désigné docs/CAHIER_DES_CHARGES_CONCEPTION_BDD.md comme cahier de référence choisi pour CRÉDIT 360° V2; aucune autre preuve d'authenticité institutionnelle n'est requise. Les anciennes références techniques de ce cahier ne remplacent pas les décisions V2 validées : Java 21, Spring Boot, Angular, Microsoft SQL Server, Flyway, Hibernate validate, Modular Monolith, permissions et seuils paramétrables, tests automatisés obligatoires; Docker, PostgreSQL, H2 et Testcontainers sont exclus. Pour les détails techniques non couverts, retenir et documenter une solution cohérente sans ajouter de règle bancaire.

## Contradictions et arbitrages
- **Analyste — arbitrage validé par l'utilisateur pour la PHASE 02 :** lorsqu'elles se contredisent, appliquer les habilitations restrictives décrites en section 4.2 du cahier. La section 4.3 reste contradictoire; sa matrice ne doit pas élargir les droits initialement seedés. Les permissions restent modifiables dynamiquement par l'administration, sous réserve des invariants serveur.
- **Auto-validation — décision validée par l'utilisateur :** le créateur d'une demande ne peut pas valider financièrement cette même demande. Cette règle est protégée au niveau de l'application et par une contrainte relationnelle/check dans le MPD.
- **Seuils :** les plafonds initiaux du cahier sont des valeurs de démonstration en MAD (Conseiller 0, Analyste 500 000, Responsable 2 000 000, Administrateur 999 999 999). Ils sont persistés comme habilitations configurables et versionnées; aucune valeur de production n'est inventée.
- **Responsable et administrateur :** appliquer les actions du cahier et la matrice initiale retenue; les invariants d'état, de seuil, de périmètre et d'auto-validation demeurent autoritaires côté serveur. Toute incompatibilité plus précise entre permissions/API et le cahier devra être arbitrée avant l'UC correspondant.
- **Workflow d'ajournement :** le cahier fait aboutir la décision depuis EN_COURS et ne définit pas d'état de reprise; la conception V2 ajoute EN_ATTENTE_DECISION/AJOURNE (D-03). Le MPD PHASE 02 conserve les états de la référence et garde UC-032 inactif sans attribution initiale; les UC de workflow qui exigent ces états restent bloqués à l'arbitrage D-03.
- Les anciennes technologies du cahier ne s'appliquent pas à V2 : stack validée et code monétaire MAD consignés ci-dessus.
- Le modèle logique préliminaire comportait des notations PostgreSQL. Le MPD SQL Server les remplace; voir docs/04-modele-physique.md.

## Périmètre
Quatre produits : immobilier, consommation, auto, professionnel. Octroi, analyse, décision, contractualisation, mise en place, suivi, impayés, recharge, mainlevée, assurance, reporting, administration. Client signataire externe, pas de portail client complet. Pas de comptabilité bancaire, KYC réglementaire complet, paiement réel, signature qualifiée ni intégration Core Banking certifiée. Données fictives uniquement en démonstration.

## Règles transversales
| ID | Origine | Règle |
|---|---|---|
| RG-01 | S | Conseiller limité à ses dossiers; analyste, responsable, administrateur disposent d'une visibilité métier plus large. Notifications strictement personnelles. |
| RG-02 | S | Taux d'endettement maximal initial 45 %. Produits avec bornes de montant et durée. |
| RG-03 | S | Pièces PDF/JPG/PNG, maximum 5 Mio proposé pour lever l'ambiguïté Mo, magic bytes et complétude obligatoires. |
| RG-04 | S | Plafonds initiaux conseiller 0, analyste 500 000, responsable 2 000 000, administrateur 999 999 999 MAD; bornes inclusives. |
| RG-05 | S | Refus motivé, décisions historisées, aucune mise en place avant les trois signatures. |
| RG-06 | S | Signataires CLIENT, CONSEILLER, RESPONSABLE; OTP et SHA-256. |
| RG-07 | S | Impayés à 30, 60, 90 jours; relance, mise en demeure, procédure. |
| RG-08 | S | Recharge : nouveau financement moins remboursement ancien crédit, frais et assurance. Validation hiérarchique. |
| RG-09 | S | Mainlevée après solde; validation puis délivrance. |
| RG-10 | P | Autorisation serveur à chaque lecture/mutation, indépendamment des menus. Analyste ne modifie ni pièces ni dossier commercial; responsable/admin ne contournent aucune condition. |
| RG-11 | P | États explicites, verrou optimiste et unicité; historique/audit dans la transaction; notification interne transactionnelle, envoi externe via outbox. |
| RG-12 | P | Montants MAD à deux décimales, BigDecimal; pas de nombres flottants pour les calculs métier. |
| RG-13 | P | Analyse terminée et à jour avant décision; montant accordé positif et <= demandé; contrôler le plafond sur le montant demandé et accordé, escalader sans modifier la décision. |
| RG-14 | P | Contrat immuable versionné avant signature; toute modification autorisée invalide les signatures précédentes; OTP individuel, expirant, à usage unique, limité en tentatives, jamais exposé. |
| RG-15 | P | Mise en place idempotente; un crédit par dossier; confirmation externe ou simulée explicite avant MIS_EN_PLACE. |
| RG-16 | P | Remboursements importés ou simulés, affectations traçables; solde uniquement si toutes obligations réglées; pas de suppression physique de mouvements financiers. |
| RG-17 | P | Jetons reset hachés, expirants, uniques; invalidation sessions après changement/reset/désactivation; réponse anti-énumération; limitation des tentatives. |
| RG-18 | P | Aucun export hors périmètre, aucun OTP, mot de passe ou jeton dans les réponses/logs. |
| RG-19 | P | Snapshot du produit, des exigences documentaires et des conditions accordées pour éviter que les changements de référentiel réécrivent le passé. |
| RG-20 | P | Séparation des tâches : aucun utilisateur ne valide sa propre demande financière; pour le crédit, acteur ayant créé le dossier distinct du décideur. |

## Calcul proposé (à confirmer)
P capital, n mois, i = taux annuel nominal / 1200 si taux exprimé en %. M = P*i/(1-(1+i)^(-n)), si i=0 M=P/n. Endettement = 100*(charges+M)/revenu; revenu strictement positif, charges >=0. Capacité = max(0,0,45*revenu-charges). Coût total = M*n (hors frais/assurance), intérêts = coût total-P. Arrondi HALF_UP à deux décimales; échéance finale ajustée pour solder le capital. Comparer l'endettement non arrondi au plafond. Exemple P=120000, taux=0, n=120, revenu=5000, charges=500 : M=1000, endettement=30 %, coût total=120000. Aucun taux produit réel n'est supposé.

## Décisions à valider avant implémentation concernée
| ID | Question | Proposition V2 |
|---|---|---|
| D-01 | Admin système peut-il décider au-delà de 2 M ? | Résolu pour V2 par priorité au cahier : plafond initial de démonstration 999 999 999 MAD; habilitation configurable. |
| D-02 | Analyste peut-il annuler, déposer ou répondre ? V1 contradictoire §4.2/4.3 | Résolu pour la matrice initiale : profil limité de la section 4.2, conformément à l'arbitrage utilisateur. |
| D-03 | Ajournement et escalade sans statut V1 | Ouvert : le cahier définit une décision AJOURNEMENT mais pas d'état AJOURNE/EN_ATTENTE_DECISION ni de reprise; conception V2 propose ces états et la reprise. |
| D-04 | Inéligibilité >45 % | Bloquer validation; permettre brouillon et instruction avec motif. Exceptions bancaires non définies. |
| D-05 | Périmètre post-octroi et agences | Conseiller limité à ses crédits; pas de notion agence en MVP. |
| D-06 | OTP/canaux/durées | Client par canal vérifié; employés via session + challenge; 5 min, 5 tentatives, renvoi temporisé 60s proposés. |
| D-07 | Déblocage/encaissement | Simulateur clairement identifié; API Core Banking réelle hors périmètre jusqu'à contrat. |
| D-08 | Impayés 1–29 jours | Retard visible dès J+1, alerte de premier niveau dès J+30. Action juridique manuelle, jamais automatique. |
| D-09 | Frais, assurance, pénalités, allocation paiements | MVP capital/intérêts contractuels, affectation explicite aux échéances; pas de pénalité inventée. |
| D-10 | Recharge et mainlevée | Recharge via nouveau dossier et nouveau cycle d'octroi; certificat uniquement après validation, pas de valeur officielle en démo. |
| D-11 | Conservation, confidentialité, signature juridique | Politique à définir avec banque; stockage privé; OTP ne vaut pas à lui seul signature qualifiée. |
| D-12 | Produits, documents requis, primes et taux | Traité pour le référentiel de démonstration : quatre produits `DEMO_*`, 16 exigences, et `annual_rate` en pourcentage nominal annuel avec conversion `/1200`. L'utilisateur valide aussi un taux annuel d'assurance en pourcentage et une prime mensuelle capital × taux / 1200; le catalogue reste vide et administrable. Non résolu pour les offres, taux, pièces et politiques bancaires officiels, qui restent à fournir. |
| D-13 | Qui peut modifier permissions et seuils ? | Admin avec audit, garde-fous et interdiction d'auto-élévation; processus d'approbation réel à définir. |
| D-14 | Délais, annulation après soumission, recours | Annulation brouillon seulement en MVP; rôle autorisé à reprendre un ajournement dépend de l'arbitrage D-03. |
