# Anomalies
## Critiques
Aucune faille backend conclue du frontend seul. Route/guard ne remplace pas les contrôles API.
## Majeures
AnalysisWorkspace mêle dashboard/file/détail/analyse/complément/décision/historique. PostDisbursement mêle impayé/recharge/assurance/mainlevée. AdminPage mêle utilisateurs/rôles/habilitations/paramètres/audit. ClientPage et DossiersPage mélangent liste/détail/mutation. Dashboards A/R partagés. UC-061 sans écran. Notifications sans lien métier et compteur calculé sur page reçue. Codes bruts dans historique dossier. Détails post-octroi à vérifier aux API. Routes crédits dupliquées. Cahier H2 obsolète en conflit avec V2.
## Mineures
Topbar sans breadcrumb/menu compte; sidebar mobile horizontale sans mode compact; styles et états à uniformiser. Build antérieur au-dessus budget: mesurer puis optimiser sans relever seuil. Audit statique sans contrôle navigateur.