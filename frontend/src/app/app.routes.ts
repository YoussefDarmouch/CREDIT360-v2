import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { homeRedirectGuard } from './core/guards/home-redirect.guard';
import { permissionGuard } from './core/guards/permission.guard';
import { ForbiddenComponent } from './features/auth/forbidden.component';
import { ChangePasswordComponent } from './features/auth/change-password.component';
import { ForgotPasswordComponent } from './features/auth/forgot-password.component';
import { LoginComponent } from './features/auth/login.component';
import { ResetPasswordComponent } from './features/auth/reset-password.component';
import { RoleHomeComponent } from './features/auth/role-home.component';
import { RootRedirectComponent } from './features/auth/root-redirect.component';
import { AdminPageComponent } from './features/admin/admin-page.component';
import { ProfileComponent } from './features/auth/profile.component';
import { CreditCatalogPageComponent } from './features/admin/credit-catalog-page.component';
import { ClientLayoutComponent } from './layout/client-layout.component';
import { ClientPageComponent } from './features/clients/client-page.component';
import { SimulationPageComponent } from './features/clients/simulation-page.component';
import { AdvisorDashboardComponent } from './features/dossiers/advisor-dashboard.component';
import { DossiersPageComponent } from './features/dossiers/dossiers-page.component';
import { NewApplicationComponent } from './features/dossiers/new-application.component';
import { AnalysisWorkspaceComponent } from './features/dossiers/analysis-workspace.component';
import { CreditPortfolioComponent } from './features/dossiers/credit-portfolio.component';
import { ClientSignatureComponent } from './features/dossiers/client-signature.component';
import { PostDisbursementPageComponent } from './features/dossiers/post-disbursement-page.component';
import { InsuranceRatesPageComponent } from './features/admin/insurance-rates-page.component';
import { GuaranteesPageComponent } from './features/dossiers/guarantees-page.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: RootRedirectComponent, canActivate: [homeRedirectGuard] },
  { path: 'login', component: LoginComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  { path: 'reset-password', component: ResetPasswordComponent },
  { path: 'signature/client', component: ClientSignatureComponent },
  { path: 'change-password', component: ChangePasswordComponent, canActivate: [authGuard, permissionGuard], data: { permission: 'UC-006' } },
  { path: 'profil', component: ProfileComponent, canActivate: [authGuard] },
  {
    path: 'simulations', component: ClientLayoutComponent, canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-010' },
    children: [{ path: '', pathMatch: 'full', component: SimulationPageComponent }],
  },
  {
    path: 'clients', component: ClientLayoutComponent, canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-008' },
    children: [
      { path: '', pathMatch: 'full', component: ClientPageComponent },
      { path: ':id', component: ClientPageComponent },
    ],
  },
  {
    path: 'dossiers/nouveau', component: ClientLayoutComponent, canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-011', roles: ['conseiller'] }, children: [{ path: '', pathMatch: 'full', component: NewApplicationComponent }],
  },
  {
    path: 'credits', component: ClientLayoutComponent, canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-038' }, children: [{ path: '', pathMatch: 'full', component: CreditPortfolioComponent }],
  },
  ...([
    {path:'impayes',permission:'UC-043',section:'impayes',roles:['conseiller','analyste','responsable']},
    {path:'recharges',permission:'UC-045',section:'recharges',roles:['conseiller','analyste','responsable']},
    {path:'mainlevees',permission:'UC-050',section:'mainlevees',roles:['conseiller','responsable']},
    {path:'assurances',permission:'UC-071',section:'assurances',roles:['conseiller','analyste','responsable']},
  ] as const).map(item=>({path:item.path,component:ClientLayoutComponent,canActivate:[authGuard,permissionGuard],data:{permission:item.permission,roles:[...item.roles,'administrateur']},children:[{path:'',pathMatch:'full' as const,component:PostDisbursementPageComponent,data:{section:item.section}}]})),
  {
    path: 'dossiers/:reference/garanties', component: ClientLayoutComponent, canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-077', roles: ['conseiller', 'analyste', 'responsable', 'administrateur'] }, children: [{ path: '', pathMatch: 'full', component: GuaranteesPageComponent }],
  },
  {
    path: 'dossiers/:reference', component: ClientLayoutComponent, canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-013', roles: ['conseiller', 'analyste', 'responsable', 'administrateur'] }, children: [{ path: '', pathMatch: 'full', component: DossiersPageComponent }],
  },
  {
    path: 'dossiers', component: ClientLayoutComponent, canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-012', roles: ['conseiller', 'analyste', 'responsable', 'administrateur'] }, children: [{ path: '', pathMatch: 'full', component: DossiersPageComponent }],
  },
  {
    path: 'analyses/a-traiter', component: ClientLayoutComponent, canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-020', roles: ['analyste', 'responsable', 'administrateur'] },
    children: [{ path: '', pathMatch: 'full', component: AnalysisWorkspaceComponent, data: { view: 'queue' } }],
  },
  {
    path: 'analyses/mes-dossiers', component: ClientLayoutComponent, canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-020', roles: ['analyste', 'responsable', 'administrateur'] },
    children: [{ path: '', pathMatch: 'full', component: AnalysisWorkspaceComponent, data: { view: 'mine' } }],
  },
  {
    path: 'analyses/decisions', component: ClientLayoutComponent, canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-028', roles: ['analyste', 'responsable', 'administrateur'] },
    children: [{ path: '', pathMatch: 'full', component: AnalysisWorkspaceComponent, data: { view: 'decisions' } }],
  },
  {
    path: 'analyses/dossier/:reference', component: ClientLayoutComponent, canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-023', roles: ['analyste', 'responsable', 'administrateur'] },
    children: [{ path: '', pathMatch: 'full', component: AnalysisWorkspaceComponent, data: { view: 'detail' } }],
  },
  { path: 'forbidden', component: ForbiddenComponent },
  ...(['conseiller', 'analyste', 'responsable', 'administrateur'] as const).map(role => ({
    path: `home/${role}`,
    component: ClientLayoutComponent,
    canActivate: [authGuard, permissionGuard],
    data: { role, permission: 'UC-060' },
    children: [{ path: '', pathMatch: 'full' as const, component: role === 'conseiller' ? AdvisorDashboardComponent
      : (role === 'analyste' || role === 'responsable') ? AnalysisWorkspaceComponent : RoleHomeComponent,
      data: { view: role === 'analyste' || role === 'responsable' ? 'dashboard' : undefined } }],
  })),
  {
    path: 'admin', component: ClientLayoutComponent, canActivate: [authGuard, permissionGuard],
    data: { role: 'administrateur' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', component: AdminPageComponent, canActivate: [permissionGuard], data: { section: 'dashboard', permission: 'UC-060' } },
      { path: 'credits', component: CreditPortfolioComponent, canActivate: [permissionGuard], data: { permission: 'UC-038' } },
      { path: 'utilisateurs', component: AdminPageComponent, canActivate: [permissionGuard], data: { section: 'users', permission: 'UC-062' } },
      { path: 'roles', component: AdminPageComponent, canActivate: [permissionGuard], data: { section: 'roles', permission: 'UC-064' } },
      { path: 'types-credits', component: CreditCatalogPageComponent, canActivate: [permissionGuard], data: { catalogSection: 'products', permission: 'UC-065' } },
      { path: 'pieces-requises', component: CreditCatalogPageComponent, canActivate: [permissionGuard], data: { catalogSection: 'documents', permission: 'UC-066' } },
      { path: 'habilitations', component: AdminPageComponent, canActivate: [permissionGuard], data: { section: 'authorizations', permission: 'UC-067' } },
      { path: 'parametres', component: AdminPageComponent, canActivate: [permissionGuard], data: { section: 'parameters', permission: 'UC-068' } },
      { path: 'audit', component: AdminPageComponent, canActivate: [permissionGuard], data: { section: 'audit', permission: 'UC-069' } },
      { path: 'assurances', component: InsuranceRatesPageComponent, canActivate: [permissionGuard], data: { permission: 'UC-070' } },
    ],
  },
  { path: '**', redirectTo: '' },
];
