

# Acteurs et permissions — cible proposée

La matrice ci-dessus est synchronisée avec la validation utilisateur de séparation stricte des rôles et la migration additive V020. UC-071 (lecture assurance) et UC-072 (lecture certificat) sont distinctes des mutations UC-054 à UC-057 et de la délivrance UC-053. UC-010 reste consultable par les quatre rôles; la création de simulations est réservée à C/M. Les mutations commerciales de dossier UC-011/014/015/016/018/019/026 sont réservées à C. Les restrictions DENY individuelles restent soustractives et ne sont jamais modifiées par cette synchronisation.

C = Conseiller, A = Analyste, R = Responsable, M = Administrateur. Public = non authentifié; Client = signataire externe avec challenge lié au contrat; Système = tâche interne, jamais endpoint public.

Arbitrage PHASE 02 validé par l'utilisateur : pour les habilitations initiales de l'analyste, suivre le profil limité de la section 4.2 du cahier lorsque sa section 4.3 diverge. Ne pas attribuer les droits analyste de création/modification commerciale, dépôt/retrait/soumission/annulation de dossier ni réponse aux compléments. La matrice dynamique demeure administrable, et les invariants d'état et d'habilitation restent obligatoires. Le créateur d'une demande ne peut jamais approuver financièrement cette demande (décision RG-20 validée par l'utilisateur).

C : création et suivi des dossiers dont il est propriétaire; lecture clients liés ou créés par lui, pas de recherche globale. A : lecture métier, prise en charge exclusive, analyse et décision selon seuil. R : supervision, actions métier conditionnelles, approbation post-octroi. M : administration et métier en démo selon D-01; aucun contournement des états ni auto-approbation. Les modifications commerciales par R/M sont auditées. Toute action de mutation nécessite le périmètre correspondant. L'API retourne les actions autorisées calculées côté serveur; l'UI ne décide jamais seule.

Pour UC-008, le périmètre du CONSEILLER est calculé par le serveur: client créé par lui ou rattaché à une demande qu'il a créée. Le filtrage intervient avant pagination; l'accès direct à une fiche hors périmètre est indistinguable d'une fiche absente. Les détails sont consignés dans [PHASE 05.2 — Clients](phase05-clients.md).

## Matrice par action
| UC | Action | Acteurs autorisés (sous conditions du UC) |
|---|---|---|
| UC-001 | Connexion | Public |
| UC-002 | Déconnexion | C A R M |
| UC-003 | Demander reset | Public |
| UC-004 | Réinitialiser mot de passe | Public |
| UC-005 | Consulter profil | C A R M |
| UC-006 | Changer mot de passe | C A R M |
| UC-007 | Créer client | C M |
| UC-008 | Rechercher client | C A R M |
| UC-009 | Modifier client | C M |
| UC-010 | Simuler crédit | C A R M |
| UC-011 | Créer brouillon | C |
| UC-012 | Lister dossiers | C A R M |
| UC-013 | Consulter dossier | C A R M |
| UC-014 | Modifier brouillon | C |
| UC-015 | Déposer pièce | C |
| UC-016 | Retirer pièce | C |
| UC-017 | Télécharger pièce | C A R M |
| UC-018 | Soumettre dossier | C |
| UC-019 | Annuler brouillon | C |
| UC-020 | Voir file analyse | A R M |
| UC-021 | Prendre en charge | A R M |
| UC-022 | Libérer dossier | A R M |
| UC-023 | Enregistrer analyse | A R M |
| UC-024 | Terminer analyse | A R M |
| UC-025 | Demander complément | A R M |
| UC-026 | Répondre complément | C |
| UC-027 | Clôturer complément | A R M |
| UC-028 | Vérifier habilitation | C A R M |
| UC-029 | Valider crédit | A R M |
| UC-030 | Refuser crédit | A R M |
| UC-031 | Ajourner crédit | Non attribue |
| UC-032 | Reprendre ajournement | Non attribue |
| UC-033 | Escalader décision | A R M |
| UC-034 | Préparer contrat | C |
| UC-035 | Envoyer OTP | C R |
| UC-036 | Confirmer signature | C R Client |
| UC-037 | Mettre en place | R M |
| UC-038 | Consulter crédits | C A R M |
| UC-039 | Consulter échéancier | C A R M |
| UC-040 | Enregistrer paiement simulé | R M |
| UC-041 | Clôturer crédit | R M |
| UC-042 | Détecter retards | Systeme |
| UC-043 | Consulter impayés | C A R M |
| UC-044 | Enregistrer action recouvrement | C R M |
| UC-045 | Simuler recharge | C A R M |
| UC-046 | Demander recharge | R M |
| UC-047 | Valider recharge | R M |
| UC-048 | Refuser recharge | R M |
| UC-049 | Exécuter recharge simulée | R M |
| UC-050 | Demander mainlevée | C R M |
| UC-051 | Valider mainlevée | R M |
| UC-052 | Refuser mainlevée | R M |
| UC-053 | Délivrer mainlevée | R M |
| UC-054 | Proposer assurance | C R M |
| UC-055 | Souscrire assurance | C R M |
| UC-056 | Activer assurance | R M |
| UC-057 | Résilier assurance | R M |
| UC-058 | Lister notifications | C A R M |
| UC-059 | Marquer notification lue | C A R M |
| UC-060 | Consulter indicateurs | C A R M |
| UC-061 | Exporter rapport | C A R M |
| UC-062 | Créer utilisateur | M |
| UC-063 | Modifier utilisateur | M |
| UC-064 | Modifier permissions | M |
| UC-065 | Gérer produit crédit | M |
| UC-066 | Gérer pièces requises | M |
| UC-067 | Modifier seuil | M |
| UC-068 | Modifier paramètre | M |
| UC-069 | Consulter audit | M |
| UC-070 | Gérer les taux d’assurance | M |
| UC-071 | Consulter les assurances (lecture seule) | C A R M |
| UC-072 | Consulter/télécharger un certificat de mainlevée | C R M |

## Permissions Garanties — V021

UC-073 : proposition/modification par CONSEILLER. UC-074 : évaluation par ANALYSTE, RESPONSABLE ou ADMINISTRATEUR selon permission effective. UC-075 : exigence avec habilitation financière par un décideur. UC-076 : confirmation documentaire par RESPONSABLE. UC-077 : lecture dans le périmètre par les quatre rôles. UC-078 : suivi de radiation externe par RESPONSABLE/ADMINISTRATEUR autorisé. Les restrictions individuelles DENY s'appliquent à ces permissions. Le montant garanti ne dépasse pas les habilitations effectives de l'acteur qui l'inscrit.