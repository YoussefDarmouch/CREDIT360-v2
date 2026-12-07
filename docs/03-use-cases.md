# Catalogue des cas d’utilisation

Tous les UC sont des spécifications V2 proposées. Les règles RG et décisions D sont dans 01. Les écritures critiques ajoutent audit et historique si changement d’état. Les lectures n’altèrent pas le métier. Les acteurs non listés sont interdits; le périmètre et l’état restent obligatoires.

## UC-001 — Connexion
**Module :** Auth  
**Acteurs :** Public  
**Déclencheur :** POST /auth/login  
**Préconditions :** Compte actif et identifiants valides.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter connexion, retourner le résultat.

**Postcondition :** Session créée et rôle retourné.

**Alternative / erreur :** Identifiants invalides ou compte inactif: 401, aucune session.

**Données :** `utilisateurs,sessions`. **Règles :** RG-17, RG-18. **Tests :** T-001-01, T-001-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-002 — Déconnexion
**Module :** Auth  
**Acteurs :** C A R M  
**Déclencheur :** POST /auth/logout  
**Préconditions :** Session valide.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter déconnexion, retourner le résultat.

**Postcondition :** Session révoquée.

**Alternative / erreur :** Session déjà révoquée: 401; aucune nouvelle session.

**Données :** `sessions`. **Règles :** RG-17. **Tests :** T-002-01, T-002-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-003 — Demander reset
**Module :** Auth  
**Acteurs :** Public  
**Déclencheur :** POST /auth/forgot-password  
**Préconditions :** Adresse syntaxiquement valide.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter demander reset, retourner le résultat.

**Postcondition :** 202 générique; jeton haché si compte actif.

**Alternative / erreur :** Adresse inconnue: même 202, aucun jeton créé.

**Données :** `password_reset_tokens,outbox`. **Règles :** RG-17, RG-18. **Tests :** T-003-01, T-003-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-004 — Réinitialiser mot de passe
**Module :** Auth  
**Acteurs :** Public  
**Déclencheur :** POST /auth/reset-password  
**Préconditions :** Jeton valide non consommé et mot de passe conforme.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter réinitialiser mot de passe, retourner le résultat.

**Postcondition :** Mot de passe changé, jeton consommé et sessions révoquées.

**Alternative / erreur :** Jeton expiré ou utilisé: 400, aucun changement.

**Données :** `password_reset_tokens,utilisateurs,sessions`. **Règles :** RG-17. **Tests :** T-004-01, T-004-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-005 — Consulter profil
**Module :** Auth  
**Acteurs :** C A R M  
**Déclencheur :** GET /auth/me  
**Préconditions :** Session valide.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter consulter profil, retourner le résultat.

**Postcondition :** Profil personnel sans secret.

**Alternative / erreur :** Session invalide: 401.

**Données :** `utilisateurs`. **Règles :** RG-17, RG-18. **Tests :** T-005-01, T-005-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-006 — Changer mot de passe
**Module :** Auth  
**Acteurs :** C A R M  
**Déclencheur :** POST /auth/change-password  
**Préconditions :** Ancien mot de passe valide et nouveau conforme.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter changer mot de passe, retourner le résultat.

**Postcondition :** Mot de passe changé, sessions révoquées.

**Alternative / erreur :** Ancien mot de passe incorrect: 400.

**Données :** `utilisateurs,sessions`. **Règles :** RG-17. **Tests :** T-006-01, T-006-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-007 — Créer client
**Module :** Client  
**Acteurs :** C R M  
**Déclencheur :** POST /clients  
**Préconditions :** Identité valide et CIN non existante.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter créer client, retourner le résultat.

**Postcondition :** Client créé.

**Alternative / erreur :** CIN déjà utilisée: 409; aucun doublon.

**Données :** `clients`. **Règles :** RG-01, RG-10. **Tests :** T-007-01, T-007-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-008 — Rechercher client
**Module :** Client  
**Acteurs :** C A R M  
**Déclencheur :** GET /clients  
**Préconditions :** Recherche autorisée dans le périmètre.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter rechercher client, retourner le résultat.

**Postcondition :** Résultats filtrés et paginés.

**Alternative / erreur :** Client hors périmètre: absent des résultats.

**Données :** `clients,dossiers`. **Règles :** RG-01, RG-18. **Tests :** T-008-01, T-008-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-009 — Modifier client
**Module :** Client  
**Acteurs :** C R M  
**Déclencheur :** PATCH /clients/{id}  
**Préconditions :** Client accessible et version correcte.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter modifier client, retourner le résultat.

**Postcondition :** Coordonnées mises à jour sans altérer snapshots.

**Alternative / erreur :** Version obsolète: 409.

**Données :** `clients`. **Règles :** RG-01, RG-11, RG-19. **Tests :** T-009-01, T-009-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-010 — Simuler crédit
**Module :** Simulation  
**Acteurs :** C M pour créer; C A R M pour consulter l'historique et le détail.  
**Déclencheur :** POST /simulations pour le calcul; GET /simulations et GET /simulations/{id} pour la consultation.  
**Préconditions :** Produit actif, montant/durée valides, revenu positif.

**Nominal :** le CONSEILLER ou l'ADMINISTRATEUR autorisé choisit un produit actif du catalogue, saisit le capital, la durée, le revenu net mensuel et le total des charges de crédit existantes. Il peut associer un client auquel il a accès avec UC-008. Le serveur relit les paramètres du produit, vérifie les bornes et les droits, calcule puis enregistre les entrées et résultats avec le taux et le libellé du produit en snapshot, et écrit l’événement d’audit dans la même transaction. Aucun dossier n’est créé. L'ANALYSTE et le RESPONSABLE consultent les simulations selon leur périmètre, sans pouvoir en créer.

**Postcondition :** Calcul serveur et éligibilité persistés.

**Alternative / erreur :** revenu nul/négatif, charges négatives, produit inactif/inexistant ou montant/durée hors bornes: 400 sans écriture. Client inaccessible: refus sans simulation enregistrée. Permission UC-010 absente: 403 sans écriture. Ratio d’endettement au-delà du paramètre `MAX_DEBT_RATIO_PERCENT` (valeur initiale PFE 45 %, seuil inclusif): résultat non éligible, simulation conservée. GET historique et détail sont limités aux simulations créées par l’utilisateur. `annual_rate` est le pourcentage nominal annuel; taux mensuel décimal = `annual_rate / 1200`. Mensualité affichée arrondie HALF_UP à 2 décimales; total calculé avec la mensualité intermédiaire non arrondie, multipliée par la durée, puis arrondie à 2 décimales; ratio comparé avant arrondi.

**Données :** `credit_simulations,credit_products,system_parameters,clients,audit_logs`. **Règles :** RG-02, RG-12, confidentialité et périmètre client. **Tests :** T-010-01 à T-010-08. Les refus ne créent pas de simulation ni d’audit de succès.

## UC-011 — Créer brouillon
**Module :** Dossier  
**Acteurs :** C R M  
**Déclencheur :** POST /dossiers  
**Préconditions :** Client accessible et produit actif.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter créer brouillon, retourner le résultat.

**Postcondition :** Dossier A_COMPLETER avec checklist figée.

**Alternative / erreur :** Produit inactif: 409.

**Données :** `dossiers,clients,dossier_exigences`. **Règles :** RG-01, RG-19. **Tests :** T-011-01, T-011-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-012 — Lister dossiers
**Module :** Dossier  
**Acteurs :** C A R M  
**Déclencheur :** GET /dossiers  
**Préconditions :** Utilisateur authentifié.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter lister dossiers, retourner le résultat.

**Postcondition :** Liste filtrée par périmètre.

**Alternative / erreur :** Conseiller ne voit aucun dossier tiers.

**Données :** `dossiers`. **Règles :** RG-01, RG-18. **Tests :** T-012-01, T-012-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-013 — Consulter dossier
**Module :** Dossier  
**Acteurs :** C A R M  
**Déclencheur :** GET /dossiers/{ref}  
**Préconditions :** Dossier accessible.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter consulter dossier, retourner le résultat.

**Postcondition :** Détail et actions autorisées.

**Alternative / erreur :** Dossier tiers conseiller: 403.

**Données :** `dossiers`. **Règles :** RG-01, RG-10. **Tests :** T-013-01, T-013-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-014 — Modifier brouillon
**Module :** Dossier  
**Acteurs :** C R M  
**Déclencheur :** PATCH /dossiers/{ref}  
**Préconditions :** A_COMPLETER et version valide.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter modifier brouillon, retourner le résultat.

**Postcondition :** Données mises à jour, simulation précédente invalidée si nécessaire.

**Alternative / erreur :** EN_ANALYSE: 409.

**Données :** `dossiers,simulations`. **Règles :** RG-11, RG-19. **Tests :** T-014-01, T-014-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-015 — Déposer pièce
**Module :** Piece  
**Acteurs :** C R M  
**Déclencheur :** POST /dossiers/{ref}/pieces  
**Préconditions :** A_COMPLETER ou COMPLEMENT_REQUIS, exigence applicable.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter déposer pièce, retourner le résultat.

**Postcondition :** Pièce privée déposée et checklist recalculée.

**Alternative / erreur :** Fichier >5 Mio: 413; signature fichier invalide: 400.

**Données :** `pieces_deposees,fichiers`. **Règles :** RG-03, RG-10. **Tests :** T-015-01, T-015-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-016 — Retirer pièce
**Module :** Piece  
**Acteurs :** C R M  
**Déclencheur :** DELETE /dossiers/{ref}/pieces/{id}  
**Préconditions :** Pièce appartenant au dossier modifiable.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter retirer pièce, retourner le résultat.

**Postcondition :** Pièce marquée retirée.

**Alternative / erreur :** Pièce d’un autre dossier: 404; dossier accepté: 409.

**Données :** `pieces_deposees`. **Règles :** RG-03, RG-10. **Tests :** T-016-01, T-016-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-017 — Télécharger pièce
**Module :** Piece  
**Acteurs :** C A R M  
**Déclencheur :** GET /dossiers/{ref}/pieces/{id}/contenu  
**Préconditions :** Accès dossier et pièce associée.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter télécharger pièce, retourner le résultat.

**Postcondition :** Flux privé sans chemin disque exposé.

**Alternative / erreur :** Pièce tierce: 404.

**Données :** `pieces_deposees,fichiers`. **Règles :** RG-01, RG-18. **Tests :** T-017-01, T-017-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-018 — Soumettre dossier
**Module :** Dossier  
**Acteurs :** C R M  
**Déclencheur :** POST /dossiers/{ref}/soumettre  
**Préconditions :** A_COMPLETER, toutes pièces obligatoires valides.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter soumettre dossier, retourner le résultat.

**Postcondition :** EN_ANALYSE et notification file analyse.

**Alternative / erreur :** Pièce manquante: 409, reste A_COMPLETER.

**Données :** `dossiers,dossier_exigences,pieces_deposees`. **Règles :** RG-03, RG-11. **Tests :** T-018-01, T-018-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-019 — Annuler brouillon
**Module :** Dossier  
**Acteurs :** C R M  
**Déclencheur :** POST /dossiers/{ref}/annuler  
**Préconditions :** A_COMPLETER et motif renseigné.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter annuler brouillon, retourner le résultat.

**Postcondition :** ANNULE.

**Alternative / erreur :** EN_ANALYSE: 409.

**Données :** `dossiers`. **Règles :** RG-10, RG-11. **Tests :** T-019-01, T-019-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-020 — Voir file analyse
**Module :** Analyse  
**Acteurs :** A R M  
**Déclencheur :** GET /analyses/a-traiter  
**Préconditions :** Permission ANALYSE_LIRE.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter voir file analyse, retourner le résultat.

**Postcondition :** Dossiers EN_ANALYSE non affectés.

**Alternative / erreur :** Conseiller: 403.

**Données :** `dossiers`. **Règles :** RG-10. **Tests :** T-020-01, T-020-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-021 — Prendre en charge
**Module :** Analyse  
**Acteurs :** A R M  
**Déclencheur :** POST /dossiers/{ref}/prendre-en-charge  
**Préconditions :** EN_ANALYSE sans affectation.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter prendre en charge, retourner le résultat.

**Postcondition :** EN_COURS, analyste affecté.

**Alternative / erreur :** Deux prises simultanées: une réussite, autre 409.

**Données :** `dossiers,analyses_dossiers`. **Règles :** RG-11. **Tests :** T-021-01, T-021-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-022 — Libérer dossier
**Module :** Analyse  
**Acteurs :** A R M  
**Déclencheur :** POST /dossiers/{ref}/liberer  
**Préconditions :** EN_COURS et analyste affecté ou superviseur habilité.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter libérer dossier, retourner le résultat.

**Postcondition :** EN_ANALYSE, affectation retirée.

**Alternative / erreur :** Analyste non affecté: 403.

**Données :** `dossiers`. **Règles :** RG-10, RG-11. **Tests :** T-022-01, T-022-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-023 — Enregistrer analyse
**Module :** Analyse  
**Acteurs :** A R M  
**Déclencheur :** PUT /dossiers/{ref}/analyse  
**Préconditions :** EN_COURS, analyste affecté.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter enregistrer analyse, retourner le résultat.

**Postcondition :** Calcul financier et observations enregistrés.

**Alternative / erreur :** Analyse par utilisateur non affecté: 403.

**Données :** `analyses_dossiers,dossiers`. **Règles :** RG-02, RG-10, RG-12. **Tests :** T-023-01, T-023-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-024 — Terminer analyse
**Module :** Analyse  
**Acteurs :** A R M  
**Déclencheur :** POST /dossiers/{ref}/analyse/terminer  
**Préconditions :** EN_COURS et analyse complète.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter terminer analyse, retourner le résultat.

**Postcondition :** Analyse figée, EN_ATTENTE_DECISION.

**Alternative / erreur :** Données manquantes: 409.

**Données :** `analyses_dossiers,dossiers`. **Règles :** RG-11, RG-13. **Tests :** T-024-01, T-024-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-025 — Demander complément
**Module :** Complement  
**Acteurs :** A R M  
**Déclencheur :** POST /dossiers/{ref}/complements  
**Préconditions :** EN_COURS ou EN_ATTENTE_DECISION, motif.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter demander complément, retourner le résultat.

**Postcondition :** COMPLEMENT_REQUIS, analyse invalidée.

**Alternative / erreur :** Motif absent: 400.

**Données :** `complements_dossiers,dossiers`. **Règles :** RG-10, RG-11, RG-13. **Tests :** T-025-01, T-025-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-026 — Répondre complément
**Module :** Complement  
**Acteurs :** C R M  
**Déclencheur :** POST /dossiers/{ref}/complements/{id}/repondre  
**Préconditions :** Complément EN_ATTENTE, dossier accessible.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter répondre complément, retourner le résultat.

**Postcondition :** Complément REPONDU, dossier reste COMPLEMENT_REQUIS.

**Alternative / erreur :** Complément clôturé: 409.

**Données :** `complements_dossiers`. **Règles :** RG-01, RG-11. **Tests :** T-026-01, T-026-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-027 — Clôturer complément
**Module :** Complement  
**Acteurs :** A R M  
**Déclencheur :** POST /dossiers/{ref}/complements/{id}/cloturer  
**Préconditions :** Complément REPONDU, réponse vérifiée.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter clôturer complément, retourner le résultat.

**Postcondition :** CLOTURE; si tous clos retour EN_ANALYSE sans affectation.

**Alternative / erreur :** Complément EN_ATTENTE: 409.

**Données :** `complements_dossiers,dossiers`. **Règles :** RG-11, RG-13. **Tests :** T-027-01, T-027-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-028 — Vérifier habilitation
**Module :** Decision  
**Acteurs :** C A R M  
**Déclencheur :** GET /dossiers/{ref}/habilitations  
**Préconditions :** Dossier accessible.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter vérifier habilitation, retourner le résultat.

**Postcondition :** Autorise, rôle requis et motif retournés.

**Alternative / erreur :** Montant au-dessus du plafond: autorise=false.

**Données :** `dossiers,seuils_habilitations`. **Règles :** RG-04, RG-13, RG-20. **Tests :** T-028-01, T-028-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-029 — Valider crédit
**Module :** Decision  
**Acteurs :** A R M  
**Déclencheur :** POST /dossiers/{ref}/decisions/valider  
**Préconditions :** EN_ATTENTE_DECISION, analyse éligible, seuil et séparation respectés.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter valider crédit, retourner le résultat.

**Postcondition :** ACCEPTE, décision et conditions figées.

**Alternative / erreur :** Plafond dépassé: 403; analyse périmée: 409.

**Données :** `decisions,dossiers,analyses_dossiers`. **Règles :** RG-02, RG-04, RG-05, RG-13, RG-20. **Tests :** T-029-01, T-029-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-030 — Refuser crédit
**Module :** Decision  
**Acteurs :** A R M  
**Déclencheur :** POST /dossiers/{ref}/decisions/refuser  
**Préconditions :** EN_ATTENTE_DECISION, motif et habilitation.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter refuser crédit, retourner le résultat.

**Postcondition :** REFUSE, décision historisée.

**Alternative / erreur :** Motif absent: 400.

**Données :** `decisions,dossiers`. **Règles :** RG-05, RG-11, RG-20. **Tests :** T-030-01, T-030-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-031 — Ajourner crédit
**Module :** Decision  
**Acteurs :** A R M  
**Déclencheur :** POST /dossiers/{ref}/decisions/ajourner  
**Préconditions :** EN_ATTENTE_DECISION, motif et habilitation.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter ajourner crédit, retourner le résultat.

**Postcondition :** AJOURNE.

**Alternative / erreur :** Motif absent: 400.

**Données :** `decisions,dossiers`. **Règles :** RG-05, RG-11. **Tests :** T-031-01, T-031-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-032 — Reprendre ajournement
**Module :** Decision  
**Acteurs :** A R M  
**Déclencheur :** POST /dossiers/{ref}/reprendre  
**Préconditions :** AJOURNE et permission.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter reprendre ajournement, retourner le résultat.

**Postcondition :** EN_ANALYSE, nouvelle instruction requise.

**Alternative / erreur :** REFUSE: 409.

**Données :** `dossiers`. **Règles :** RG-11, RG-13. **Tests :** T-032-01, T-032-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-033 — Escalader décision
**Module :** Decision  
**Acteurs :** A R M  
**Déclencheur :** POST /dossiers/{ref}/escalader  
**Préconditions :** EN_ATTENTE_DECISION et plafond insuffisant.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter escalader décision, retourner le résultat.

**Postcondition :** Reste EN_ATTENTE_DECISION, rôle cible notifié.

**Alternative / erreur :** Aucun rôle supérieur habilité: 409.

**Données :** `dossiers,outbox`. **Règles :** RG-04, RG-11, RG-13. **Tests :** T-033-01, T-033-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-034 — Préparer contrat
**Module :** Document  
**Acteurs :** C R M  
**Déclencheur :** POST /dossiers/{ref}/contrat  
**Préconditions :** ACCEPTE et décision valide.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter préparer contrat, retourner le résultat.

**Postcondition :** Contrat PDF versionné et empreinte enregistrée.

**Alternative / erreur :** Dossier non accepté: 409.

**Données :** `documents_dossiers,fichiers`. **Règles :** RG-05, RG-14. **Tests :** T-034-01, T-034-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-035 — Envoyer OTP
**Module :** Signature  
**Acteurs :** C R M  
**Déclencheur :** POST /dossiers/{ref}/signatures/{signataire}/otp  
**Préconditions :** ACCEPTE, contrat courant, acteur habilité pour signataire.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter envoyer otp, retourner le résultat.

**Postcondition :** Challenge créé, 202 sans code dans réponse.

**Alternative / erreur :** Renvoi trop rapide: 429.

**Données :** `signature_otp_challenges,outbox`. **Règles :** RG-06, RG-14. **Tests :** T-035-01, T-035-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-036 — Confirmer signature
**Module :** Signature  
**Acteurs :** C R M Client  
**Déclencheur :** POST /dossiers/{ref}/signatures/{signataire}/confirmer  
**Préconditions :** Challenge valide lié au signataire et au contrat, identité vérifiée.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter confirmer signature, retourner le résultat.

**Postcondition :** Signature unique; SIGNE si trois signatures valides.

**Alternative / erreur :** OTP erroné: 400 et compteur incrémenté; expiré: 400.

**Données :** `signature_otp_challenges,signatures_digitales,dossiers`. **Règles :** RG-06, RG-14. **Tests :** T-036-01, T-036-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-037 — Mettre en place
**Module :** Credit  
**Acteurs :** C R M  
**Déclencheur :** POST /dossiers/{ref}/mise-en-place  
**Préconditions :** SIGNE, trois signatures courantes et clé idempotence.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter mettre en place, retourner le résultat.

**Postcondition :** Opération enregistrée; MIS_EN_PLACE seulement après confirmation.

**Alternative / erreur :** Signature manquante: 409; rejeu même clé: même opération.

**Données :** `credits,echeances,dossiers,operations_deblocage,outbox`. **Règles :** RG-05, RG-11, RG-15. **Tests :** T-037-01, T-037-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-038 — Consulter crédits
**Module :** Credit  
**Acteurs :** C A R M  
**Déclencheur :** GET /credits  
**Préconditions :** Périmètre autorisé.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter consulter crédits, retourner le résultat.

**Postcondition :** Liste des crédits et soldes.

**Alternative / erreur :** Crédit hors périmètre exclu.

**Données :** `credits,dossiers`. **Règles :** RG-01, RG-18. **Tests :** T-038-01, T-038-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-039 — Consulter échéancier
**Module :** Credit  
**Acteurs :** C A R M  
**Déclencheur :** GET /credits/{ref}/echeances  
**Préconditions :** Crédit accessible.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter consulter échéancier, retourner le résultat.

**Postcondition :** Échéancier et montants restant dus.

**Alternative / erreur :** Crédit tiers conseiller: 403.

**Données :** `credits,echeances`. **Règles :** RG-01, RG-16. **Tests :** T-039-01, T-039-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-040 — Enregistrer paiement simulé
**Module :** Remboursement  
**Acteurs :** R M  
**Déclencheur :** POST /credits/{ref}/remboursements  
**Préconditions :** Mode démo, crédit actif, montant positif et référence unique.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter enregistrer paiement simulé, retourner le résultat.

**Postcondition :** Paiement affecté; soldes recalculés atomiquement.

**Alternative / erreur :** Référence réutilisée avec contenu différent: 409.

**Données :** `remboursements,affectations_remboursements,echeances,credits`. **Règles :** RG-11, RG-16. **Tests :** T-040-01, T-040-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-041 — Clôturer crédit
**Module :** Credit  
**Acteurs :** R M  
**Déclencheur :** POST /credits/{ref}/cloturer  
**Préconditions :** Toutes obligations réglées, aucune opération en attente.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter clôturer crédit, retourner le résultat.

**Postcondition :** Crédit SOLDE, dossier SOLDE.

**Alternative / erreur :** Solde restant >0: 409.

**Données :** `credits,dossiers`. **Règles :** RG-09, RG-16. **Tests :** T-041-01, T-041-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-042 — Détecter retards
**Module :** Impaye  
**Acteurs :** Système  
**Déclencheur :** JOB detection-impayes  
**Préconditions :** Échéance non réglée et date de référence.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter détecter retards, retourner le résultat.

**Postcondition :** Alerte unique par épisode, niveau recalculé.

**Alternative / erreur :** Paiement intégral: aucune nouvelle alerte, régularisation si ouverte.

**Données :** `echeances,alertes_impayes`. **Règles :** RG-07, RG-11, RG-16. **Tests :** T-042-01, T-042-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-043 — Consulter impayés
**Module :** Impaye  
**Acteurs :** C A R M  
**Déclencheur :** GET /impayes  
**Préconditions :** Périmètre autorisé.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter consulter impayés, retourner le résultat.

**Postcondition :** Liste et jours de retard.

**Alternative / erreur :** Alerte hors périmètre exclue.

**Données :** `alertes_impayes,credits`. **Règles :** RG-01, RG-07. **Tests :** T-043-01, T-043-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-044 — Enregistrer action recouvrement
**Module :** Impaye  
**Acteurs :** C R M  
**Déclencheur :** POST /impayes/{id}/actions  
**Préconditions :** Alerte ouverte, action autorisée, motif.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter enregistrer action recouvrement, retourner le résultat.

**Postcondition :** Action historisée; PDF brouillon si mise en demeure.

**Alternative / erreur :** Alerte régularisée: 409.

**Données :** `actions_recouvrement,alertes_impayes,documents_dossiers`. **Règles :** RG-07, RG-11. **Tests :** T-044-01, T-044-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-045 — Simuler recharge
**Module :** Recharge  
**Acteurs :** C A R M  
**Déclencheur :** POST /recharges/simuler  
**Préconditions :** Crédit actif accessible et montant valide.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter simuler recharge, retourner le résultat.

**Postcondition :** Solde net calculé à partir des données serveur.

**Alternative / erreur :** Solde net négatif: 422, aucune demande.

**Données :** `credits`. **Règles :** RG-08, RG-12. **Tests :** T-045-01, T-045-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-046 — Demander recharge
**Module :** Recharge  
**Acteurs :** C R M  
**Déclencheur :** POST /recharges  
**Préconditions :** Simulation valide et crédit actif.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter demander recharge, retourner le résultat.

**Postcondition :** Demande EN_ATTENTE et nouveau dossier lié.

**Alternative / erreur :** Demande ouverte déjà existante: 409.

**Données :** `recharges_credits,dossiers`. **Règles :** RG-08, RG-11. **Tests :** T-046-01, T-046-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-047 — Valider recharge
**Module :** Recharge  
**Acteurs :** R M  
**Déclencheur :** POST /recharges/{ref}/valider  
**Préconditions :** Nouveau dossier signé, solde ancien crédit confirmé, habilitation.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter valider recharge, retourner le résultat.

**Postcondition :** VALIDEE, prête à mise en place dédiée.

**Alternative / erreur :** Solde ancien crédit modifié: 409, recalcul requis.

**Données :** `recharges_credits,dossiers`. **Règles :** RG-04, RG-08, RG-20. **Tests :** T-047-01, T-047-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-048 — Refuser recharge
**Module :** Recharge  
**Acteurs :** R M  
**Déclencheur :** POST /recharges/{ref}/refuser  
**Préconditions :** EN_ATTENTE, motif, acteur distinct.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter refuser recharge, retourner le résultat.

**Postcondition :** REFUSEE.

**Alternative / erreur :** Déjà validée: 409.

**Données :** `recharges_credits`. **Règles :** RG-08, RG-11, RG-20. **Tests :** T-048-01, T-048-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-049 — Exécuter recharge simulée
**Module :** Recharge  
**Acteurs :** R M  
**Déclencheur :** POST /recharges/{ref}/executer  
**Préconditions :** VALIDEE et conditions inchangées, mode démo.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter exécuter recharge simulée, retourner le résultat.

**Postcondition :** EXECUTEE, ancien crédit soldé et nouveau créé atomiquement.

**Alternative / erreur :** Échec simulation: rollback; pas de double financement.

**Données :** `recharges_credits,credits,operations_deblocage`. **Règles :** RG-08, RG-11, RG-15, RG-16. **Tests :** T-049-01, T-049-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-050 — Demander mainlevée
**Module :** Mainlevee  
**Acteurs :** C R M  
**Déclencheur :** POST /mainlevees  
**Préconditions :** Crédit SOLDE, garantie active.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter demander mainlevée, retourner le résultat.

**Postcondition :** EN_ATTENTE.

**Alternative / erreur :** Crédit actif: 409.

**Données :** `mainlevees,garanties,credits`. **Règles :** RG-09. **Tests :** T-050-01, T-050-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-051 — Valider mainlevée
**Module :** Mainlevee  
**Acteurs :** R M  
**Déclencheur :** POST /mainlevees/{ref}/valider  
**Préconditions :** EN_ATTENTE et acteur distinct du demandeur.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter valider mainlevée, retourner le résultat.

**Postcondition :** VALIDEE.

**Alternative / erreur :** Demande propre: 403.

**Données :** `mainlevees`. **Règles :** RG-09, RG-20. **Tests :** T-051-01, T-051-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-052 — Refuser mainlevée
**Module :** Mainlevee  
**Acteurs :** R M  
**Déclencheur :** POST /mainlevees/{ref}/refuser  
**Préconditions :** EN_ATTENTE, motif et acteur distinct.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter refuser mainlevée, retourner le résultat.

**Postcondition :** REFUSEE.

**Alternative / erreur :** Motif absent: 400.

**Données :** `mainlevees`. **Règles :** RG-09, RG-20. **Tests :** T-052-01, T-052-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-053 — Délivrer mainlevée
**Module :** Mainlevee  
**Acteurs :** R M  
**Déclencheur :** POST /mainlevees/{ref}/delivrer  
**Préconditions :** VALIDEE et certificat disponible ou générable.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter délivrer mainlevée, retourner le résultat.

**Postcondition :** DELIVREE et garantie LIBEREE.

**Alternative / erreur :** Génération PDF échoue: pas de DELIVREE.

**Données :** `mainlevees,garanties,fichiers`. **Règles :** RG-09, RG-11. **Tests :** T-053-01, T-053-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-054 — Proposer assurance
**Module :** Assurance  
**Acteurs :** C R M  
**Déclencheur :** POST /assurances  
**Préconditions :** Dossier accessible, produit assurance configuré.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter proposer assurance, retourner le résultat.

**Postcondition :** PROPOSEE avec prime calculée.

**Alternative / erreur :** Taux prime absent: 409.

**Données :** `assurances_credits,dossiers`. **Règles :** RG-12, RG-19. **Tests :** T-054-01, T-054-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-055 — Souscrire assurance
**Module :** Assurance  
**Acteurs :** C R M  
**Déclencheur :** POST /assurances/{ref}/souscrire  
**Préconditions :** PROPOSEE et consentement documenté.

Le document de consentement est importé pour la proposition concernée via `POST /assurances/{ref}/consentement` (multipart `file`). Il reçoit le type `CONSENTEMENT_ASSURANCE` et est rattaché par `credit_insurances.consent_file_id`; les justificatifs `submitted_documents` du dossier ne sont pas des consentements d'assurance. La souscription exige ce fichier lié, disponible (`READY`) et dans l'état PROPOSEE. Une seconde souscription est refusée par le contrôle d'état.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter souscrire assurance, retourner le résultat.

**Postcondition :** SOUSCRITE.

**Alternative / erreur :** Consentement manquant: 409.

**Données :** `assurances_credits`. **Règles :** RG-10, RG-11. **Tests :** T-055-01, T-055-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-056 — Activer assurance
**Module :** Assurance  
**Acteurs :** R M  
**Déclencheur :** POST /assurances/{ref}/activer  
**Préconditions :** SOUSCRITE, crédit mis en place.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter activer assurance, retourner le résultat.

**Postcondition :** ACTIVE, date effet enregistrée.

**Alternative / erreur :** Crédit absent: 409.

**Données :** `assurances_credits,credits`. **Règles :** RG-11. **Tests :** T-056-01, T-056-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-057 — Résilier assurance
**Module :** Assurance  
**Acteurs :** R M  
**Déclencheur :** POST /assurances/{ref}/resilier  
**Préconditions :** ACTIVE et motif.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter résilier assurance, retourner le résultat.

**Postcondition :** RESILIEE.

**Alternative / erreur :** PROPOSEE: 409.

**Données :** `assurances_credits`. **Règles :** RG-11. **Tests :** T-057-01, T-057-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-058 — Lister notifications
**Module :** Notification  
**Acteurs :** C A R M  
**Déclencheur :** GET /notifications  
**Préconditions :** Session valide.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter lister notifications, retourner le résultat.

**Postcondition :** Notifications du destinataire uniquement.

**Alternative / erreur :** Notification tierce exclue.

**Données :** `notifications`. **Règles :** RG-01, RG-18. **Tests :** T-058-01, T-058-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-059 — Marquer notification lue
**Module :** Notification  
**Acteurs :** C A R M  
**Déclencheur :** PATCH /notifications/{id}/lue  
**Préconditions :** Destinataire authentifié.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter marquer notification lue, retourner le résultat.

**Postcondition :** lue=true, opération idempotente.

**Alternative / erreur :** Notification tierce: 403.

**Données :** `notifications`. **Règles :** RG-01. **Tests :** T-059-01, T-059-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-060 — Consulter indicateurs
**Module :** Dashboard  
**Acteurs :** C A R M  
**Déclencheur :** GET /dashboard  
**Préconditions :** Périmètre autorisé.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter consulter indicateurs, retourner le résultat.

**Postcondition :** Agrégats calculés sur données accessibles.

**Alternative / erreur :** Conseiller: aucune donnée globale hors périmètre.

**Données :** `dossiers,credits,alertes_impayes`. **Règles :** RG-01, RG-18. **Tests :** T-060-01, T-060-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-061 — Exporter rapport
**Module :** Rapport  
**Acteurs :** C A R M  
**Déclencheur :** GET /rapports/export  
**Préconditions :** Filtres valides et permission export.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter exporter rapport, retourner le résultat.

**Postcondition :** Fichier filtré et audit export.

**Alternative / erreur :** Filtre agence/périmètre non autorisé: 403.

**Données :** `dossiers,credits`. **Règles :** RG-18. **Tests :** T-061-01, T-061-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-062 — Créer utilisateur
**Module :** Admin  
**Acteurs :** M  
**Déclencheur :** POST /admin/utilisateurs  
**Préconditions :** Admin habilité et email unique.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter créer utilisateur, retourner le résultat.

**Postcondition :** Compte créé avec invitation sécurisée.

**Alternative / erreur :** Email existant: 409.

**Données :** `utilisateurs,outbox`. **Règles :** RG-17, RG-18. **Tests :** T-062-01, T-062-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-063 — Modifier utilisateur
**Module :** Admin  
**Acteurs :** M  
**Déclencheur :** PATCH /admin/utilisateurs/{id}  
**Préconditions :** Admin habilité, version correcte.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter modifier utilisateur, retourner le résultat.

**Postcondition :** Compte actualisé; sessions révoquées si rôle/activation change.

**Alternative / erreur :** Désactivation dernier admin actif: 409.

**Données :** `utilisateurs,sessions`. **Règles :** RG-17. **Tests :** T-063-01, T-063-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-064 — Modifier permissions
**Module :** Admin  
**Acteurs :** M  
**Déclencheur :** PUT /admin/roles/{role}/permissions  
**Préconditions :** Permission administrative, règles de garde respectées.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter modifier permissions, retourner le résultat.

**Postcondition :** Matrice mise à jour et sessions impactées révoquées.

**Alternative / erreur :** Auto-élévation ou suppression garde-fou: 403.

**Données :** `roles_permissions,sessions`. **Règles :** RG-10, RG-17. **Tests :** T-064-01, T-064-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-065 — Gérer produit crédit
**Module :** Admin  
**Acteurs :** M  
**Déclencheur :** PUT /admin/types-credits/{id}  
**Préconditions :** Bornes et taux cohérents.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter gérer produit crédit, retourner le résultat.

**Postcondition :** Nouvelle version de produit.

**Alternative / erreur :** Minimum > maximum: 400.

**Données :** `types_credits`. **Règles :** RG-02, RG-19. **Tests :** T-065-01, T-065-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-066 — Gérer pièces requises
**Module :** Admin  
**Acteurs :** M  
**Déclencheur :** PUT /admin/types-credits/{id}/pieces-requises  
**Préconditions :** Produit existant, exigences valides.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter gérer pièces requises, retourner le résultat.

**Postcondition :** Référentiel versionné.

**Alternative / erreur :** Modification rétroactive checklist: interdite.

**Données :** `pieces_requises`. **Règles :** RG-03, RG-19. **Tests :** T-066-01, T-066-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-067 — Modifier seuil
**Module :** Admin  
**Acteurs :** M  
**Déclencheur :** PUT /admin/habilitations/{role}  
**Préconditions :** Admin habilité, valeurs cohérentes et justification.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter modifier seuil, retourner le résultat.

**Postcondition :** Seuil versionné et audité.

**Alternative / erreur :** Seuil négatif: 400.

**Données :** `seuils_habilitations`. **Règles :** RG-04, RG-11. **Tests :** T-067-01, T-067-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-068 — Modifier paramètre
**Module :** Admin  
**Acteurs :** M  
**Déclencheur :** PUT /admin/parametres/{cle}  
**Préconditions :** Clé autorisée, valeur typée.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter modifier paramètre, retourner le résultat.

**Postcondition :** Paramètre versionné et audité.

**Alternative / erreur :** Clé secret ou valeur invalide: 400.

**Données :** `parametres_systeme`. **Règles :** RG-11, RG-18. **Tests :** T-068-01, T-068-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

## UC-069 — Consulter audit
**Module :** Admin  
**Acteurs :** M  
**Déclencheur :** GET /admin/audit  
**Préconditions :** Admin habilité.

**Nominal :** identifier l’acteur, valider les données et les droits applicables, exécuter consulter audit, retourner le résultat.

**Postcondition :** Journal filtré et paginé sans secrets.

**Alternative / erreur :** Non-admin: 403.

**Données :** `journaux_audit`. **Règles :** RG-18. **Tests :** T-069-01, T-069-02. Les refus 4xx ne changent pas les données métier sauf compteur sécurité/audit prévu.

### Précisions d'implémentation validées — UC-007 à UC-009

UC-007 accepte uniquement une personne physique, avec CIN, prénom, nom, téléphone, adresse et profession requis; email facultatif. La CIN est normalisée par espaces de bord et majuscules selon V002. Un conflit est 409 générique, sans lecture de l'identité déjà enregistrée. UC-008 permet recherche/consultation selon la permission effective; pour le conseiller, seules les fiches créées par lui ou liées à une demande qu'il a créée sont visibles. Le filtre est appliqué avant pagination. UC-009 ne met à jour que téléphone, email, adresse et profession; la CIN et l'identité sont immuables via cette opération. L'en-tête `If-Match` protège contre les écrasements concurrents; une version obsolète retourne 409. L'absence et le hors périmètre de la fiche sont indiscernables (404). Aucune suppression/désactivation n'est définie.

### UC-007 / UC-009 — enrichissement du dossier Client (V014)

La création requiert une date de naissance non future, la ville, le pays (prérempli à Maroc côté formulaire), et une situation professionnelle contrôlée. Situation familiale et personnes à charge sont facultatives; toute valeur contrôlée est validée côté API et en base. Une profession détaillée est distincte du statut et peut être absente pour une personne retraitée ou sans emploi. Les données des clients historiques sont conservées avec NULL pour les nouveaux attributs.

La modification couvre coordonnées, attributs familiaux et professionnels. CIN, prénom, nom et date de naissance déjà présente ne peuvent être modifiés. Une date absente d'une ancienne fiche peut être complétée par UC-009 sous If-Match; l'action et son acteur sont audités sans enregistrer la date dans les détails. La politique d'âge ou d'éligibilité au crédit n'est pas déduite de la date de naissance.

## UC-071 — Consulter les assurances (lecture seule)
**Acteurs :** CONSEILLER, ANALYSTE, RESPONSABLE, ADMINISTRATEUR. **API :** `GET /api/v1/assurances` et options de lecture associées.

La permission UC-071 autorise uniquement la consultation dans le périmètre de l'appelant. Elle ne confère aucun droit de proposer, souscrire, activer ou résilier une assurance; ces mutations restent protégées par UC-054 à UC-057 et leurs rôles respectifs.

## UC-072 — Consulter ou télécharger un certificat de mainlevée
**Acteurs :** CONSEILLER, RESPONSABLE, ADMINISTRATEUR. **API :** `GET /api/v1/mainlevees/{reference}/certificat`.

Le certificat n'est accessible qu'après sa disponibilité et dans le périmètre de l'objet. UC-072 est une permission de lecture; elle ne permet ni de valider/refuser ni de délivrer le certificat (UC-051 à UC-053).

### Matrice de séparation stricte — décision utilisateur
La création/modification commerciale de clients est réservée à CONSEILLER/ADMINISTRATEUR (UC-007/009); les mutations commerciales des dossiers (UC-011/014/015/016/018/019/026) sont réservées au CONSEILLER. Les simulations restent consultables par tous, leur création étant limitée au CONSEILLER/ADMINISTRATEUR. Les droits de contrat/signature et post-octroi suivent `docs/09-roles-pages-permissions.md`; le backend impose à la fois rôle, permission effective, périmètre, état et habilitation.
# Garanties — choix de conception PFE validés

| UC | Action | Rôles | Règles essentielles |
|---|---|---|---|
| UC-073 | Proposer/modifier une garantie de dossier | CONSEILLER | HYPOTHEQUE ou GAGE; modification seulement pendant constitution du dossier; pièces dédiées privées. |
| UC-074 | Évaluer une garantie | ANALYSTE, RESPONSABLE, ADMINISTRATEUR selon permission effective | Évaluation append-only : valeur estimée en MAD, date, observations et justificatifs associés. Aucune conclusion juridique automatisée. |
| UC-075 | Exiger une garantie dans une décision | ANALYSTE, RESPONSABLE, ADMINISTRATEUR sous habilitation financière | Relier l’exigence à une décision de validation et enregistrer le montant garanti fixé par le décideur habilité. |
| UC-076 | Confirmer documentairement la constitution | RESPONSABLE | Permission dédiée; référence, date d’inscription et justificatif requis; confirmation documentaire sans certification juridique. |
| UC-077 | Consulter garanties, documents et historique | Les quatre rôles selon périmètre | Le CONSEILLER reste dans ses dossiers; autres accès soumis à permissions et périmètres. |
| UC-078 | Enregistrer le suivi d’une radiation externe | RESPONSABLE, ADMINISTRATEUR selon permission effective | Après émission du certificat : référence, date et justificatif; aucune formalité externe exécutée par le PFE. |

Une garantie n’est jamais obligatoire du seul fait du produit. La mise en place est refusée si une décision l’exige et si la confirmation documentaire manque. La clôture ouvre un suivi de mainlevée idempotent par garantie active; un suivi manuel déjà existant est réutilisé. Le demandeur système est l’acteur ayant clôturé, ce qui conserve l’interdiction d’auto-validation.
