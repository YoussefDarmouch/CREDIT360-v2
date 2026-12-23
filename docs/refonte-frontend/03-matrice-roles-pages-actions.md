# Matrice rôles/actions
C conseiller, A analyste, R responsable, M administrateur; docs/02 et 09 priment. DENY/scope/état côté serveur.
| Domaine | C | A | R | M |
|---|---|---|---|---|
| Client | 008, mutations 007/009 | lire | lire | selon UC |
| Simulation | écrire/lire 010 | lire | lire | écrire/lire |
| Dossier | création/pièces/soumettre selon UC | instruire affecté | superviser | selon matrice |
| Garantie | proposer 073/lire 077 | évaluer/exiger 074/075 habilité | 074-078 | 074/075/077/078 |
| Analyse/décision | — | 020-033 conditionnés | selon seuil | pas de bypass |
| Contrat/OTP | signataire 034-036 | — | signer si permis | pas substitution |
| Crédit/post-octroi | lire/simuler et UC autorisés | lire | actions UC | matrice |
| Admin | — | — | — | 060/062-070 |
| Notifications | 058/059 | idem | idem | idem |
Navigation: C clients/simulation/dossiers/crédit; A instruction/garanties/décisions; R supervision/signatures/mise en place; M admin/référentiels/audit. Permission effective + état, jamais rôle seul.