# Inventaire routes
35 déclarations app.routes.ts (paramètres, générées, wildcard); 27 fichiers composants.
| Route | Vue | Accès |
|---|---|---|
| / | RootRedirect | redirection session |
| /login, /forgot-password, /reset-password | Auth | public |
| /signature/client | ClientSignature | challenge externe |
| /change-password, /profil | Auth | UC-006/auth |
| /simulations | SimulationPage | UC-010 |
| /clients, /clients/:id | ClientPage liste/détail | UC-008 |
| /dossiers/nouveau | NewApplication | C/011 |
| /dossiers, /dossiers/:reference | DossiersPage | 012/013 |
| /dossiers/:reference/garanties | GuaranteesPage | 077 |
| /analyses/a-traiter, /mes-dossiers, /decisions, /dossier/:reference | AnalysisWorkspace | 020/028/023 |
| /credits, /admin/credits | CreditPortfolio | 038, doublon |
| /impayes, /recharges, /mainlevees, /assurances | PostDisbursement sections | 043/045/050/071 |
| /home/conseiller | AdvisorDashboard | 060 |
| /home/analyste, /home/responsable | AnalysisWorkspace dashboard partagé | 060 |
| /home/administrateur, /admin/dashboard | RoleHome/AdminPage | 060 |
| /admin/utilisateurs, /roles, /habilitations, /parametres, /audit | AdminPage | 062/064/067-069 |
| /admin/types-credits, /pieces-requises | CreditCatalogPage | 065/066 |
| /admin/assurances | InsuranceRatesPage | 070 |
| /forbidden, /** | Forbidden/wildcard | système |
UC-061 sans route. Entrées garanties/signature contextuelles. Services par domaine dans core/services.