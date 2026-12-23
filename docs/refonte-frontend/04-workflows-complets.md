# Workflows
Client→simulation→brouillon→pièces→soumission→affectation→analyse→décision→contrat/OTP→garanties exigées constituées→mise en place→paiements/suivi→clôture→mainlevée/radiation externe.
| Étape | UC/acteur | UI cible et condition |
|---|---|---|
| client/simulation | C/M 007-010 | listes/détail/calcul, scope |
| dossier/documents | C 011/015-019 | wizard/checklist snapshot |
| analyse/complément | A/R/M 020-027, C répond | file/détail/action séparée |
| décision | A/R/M 028-033 | habilitation/RG-20 |
| garantie | décideur 075, R 076 | décision atomique; preuve/date/réf |
| contrat/mise en place | 034-037 | signataires exacts, checklist |
| post-octroi | 038-057, 072/078 | détail/actions par statut |
Branches: complément, refus, escalade, sans garantie autorisée, garantie manquante bloquante, complète autorisée, impayé, recharge, assurance, radiation externe. Pour toute transition vérifier API, scope, version, état, audit, notification réelle et prochaine action. Aucun statut inventé.