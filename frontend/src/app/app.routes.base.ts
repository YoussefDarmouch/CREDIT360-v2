import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { homeRedirectGuard } from './core/guards/home-redirect.guard';
import { permissionGuard } from './core/guards/permission.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./features/auth/root-redirect.component').then(m => m.RootRedirectComponent), canActivate: [homeRedirectGuard] },
  { path: 'login', loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent) },
  { path: 'forgot-password', loadComponent: () => import('./features/auth/forgot-password.component').then(m => m.ForgotPasswordComponent) },
  { path: 'reset-password', loadComponent: () => import('./features/auth/reset-password.component').then(m => m.ResetPasswordComponent) },
  { path: 'signature/client', loadComponent: () => import('./features/dossiers/client-signature.component').then(m => m.ClientSignatureComponent) },
  { path: 'change-password', loadComponent: () => import('./features/auth/change-password.component').then(m => m.ChangePasswordComponent), canActivate: [authGuard, permissionGuard], data: { permission: 'UC-006' } },
  { path: 'profil', loadComponent: () => import('./features/auth/profile.component').then(m => m.ProfileComponent), canActivate: [authGuard] },
  {
    path: 'simulations', loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent), canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-010' },
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./features/clients/simulation-page.component').then(m => m.SimulationPageComponent) },
      { path: ':id', loadComponent: () => import('./features/clients/simulation-detail-page.component').then(m => m.SimulationDetailPageComponent) },
    ],
  },
  {
    path: 'clients', loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent), canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-008' },
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./features/clients/client-page.component').then(m => m.ClientPageComponent) },
      { path: ':id', loadComponent: () => import('./features/clients/client-page.component').then(m => m.ClientPageComponent) },
    ],
  },
  {
    path: 'dossiers/nouveau', loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent), canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-011', roles: ['conseiller'] }, children: [{ path: '', pathMatch: 'full', loadComponent: () => import('./features/dossiers/new-application.component').then(m => m.NewApplicationComponent) }],
  },
  {
    path: 'credits', loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent), canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-038' }, children: [{ path: '', pathMatch: 'full', loadComponent: () => import('./features/dossiers/credit-portfolio.component').then(m => m.CreditPortfolioComponent) }],
  },
  ...([
    {path:'impayes',permission:'UC-043',section:'impayes',roles:['conseiller','analyste','responsable']},
    {path:'recharges',permission:'UC-045',section:'recharges',roles:['conseiller','analyste','responsable']},
    {path:'mainlevees',permission:'UC-050',section:'mainlevees',roles:['conseiller','responsable']},
    {path:'assurances',permission:'UC-071',section:'assurances',roles:['conseiller','analyste','responsable']},
  ] as const).map(item=>({path:item.path,loadComponent:()=>import('./layout/client-layout.component').then(m=>m.ClientLayoutComponent),canActivate:[authGuard,permissionGuard],data:{permission:item.permission,roles:[...item.roles,'administrateur']},children:[{path:'',pathMatch:'full' as const,loadComponent:()=>import('./features/dossiers/post-disbursement-page.component').then(m=>m.PostDisbursementPageComponent),data:{section:item.section}}]})),
  {
    path: 'dossiers/:reference/garanties', loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent), canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-077', roles: ['conseiller', 'analyste', 'responsable', 'administrateur'] }, children: [{ path: '', pathMatch: 'full', loadComponent: () => import('./features/dossiers/guarantees-page.component').then(m => m.GuaranteesPageComponent) }],
  },
  {
    path: 'dossiers/:reference', loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent), canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-013', roles: ['conseiller', 'analyste', 'responsable', 'administrateur'] }, children: [{ path: '', pathMatch: 'full', loadComponent: () => import('./features/dossiers/dossiers-page.component').then(m => m.DossiersPageComponent) }],
  },
  {
    path: 'dossiers', loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent), canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-012', roles: ['conseiller', 'analyste', 'responsable', 'administrateur'] }, children: [{ path: '', pathMatch: 'full', loadComponent: () => import('./features/dossiers/dossiers-page.component').then(m => m.DossiersPageComponent) }],
  },
  {
    path: 'analyses/a-traiter', loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent), canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-020', roles: ['analyste', 'responsable', 'administrateur'] },
    children: [{ path: '', pathMatch: 'full', loadComponent: () => import('./features/dossiers/analysis-workspace.component').then(m => m.AnalysisWorkspaceComponent), data: { view: 'queue' } }],
  },
  {
    path: 'analyses/mes-dossiers', loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent), canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-020', roles: ['analyste', 'responsable', 'administrateur'] },
    children: [{ path: '', pathMatch: 'full', loadComponent: () => import('./features/dossiers/analysis-workspace.component').then(m => m.AnalysisWorkspaceComponent), data: { view: 'mine' } }],
  },
  {
    path: 'analyses/decisions', loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent), canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-028', roles: ['analyste', 'responsable', 'administrateur'] },
    children: [{ path: '', pathMatch: 'full', loadComponent: () => import('./features/dossiers/analysis-workspace.component').then(m => m.AnalysisWorkspaceComponent), data: { view: 'decisions' } }],
  },
  {
    path: 'analyses/dossier/:reference', loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent), canActivate: [authGuard, permissionGuard],
    data: { permission: 'UC-023', roles: ['analyste', 'responsable', 'administrateur'] },
    children: [{ path: '', pathMatch: 'full', loadComponent: () => import('./features/dossiers/analysis-workspace.component').then(m => m.AnalysisWorkspaceComponent), data: { view: 'detail' } }],
  },
  { path: 'forbidden', loadComponent: () => import('./features/auth/forbidden.component').then(m => m.ForbiddenComponent) },
  ...(['conseiller', 'analyste', 'responsable', 'administrateur'] as const).map(role => ({
    path: `home/${role}`,
    loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent),
    canActivate: [authGuard, permissionGuard],
    data: { role, permission: 'UC-060' },
    children: [{ path: '', pathMatch: 'full' as const, loadComponent: () => role === 'conseiller'
      ? import('./features/dossiers/advisor-dashboard.component').then(m => m.AdvisorDashboardComponent)
      : (role === 'analyste' || role === 'responsable')
        ? import('./features/dossiers/analysis-workspace.component').then(m => m.AnalysisWorkspaceComponent)
        : import('./features/admin/admin-page.component').then(m => m.AdminPageComponent),
      data: role === 'analyste' || role === 'responsable'
        ? { view: 'dashboard' }
        : role === 'administrateur'
          ? { section: 'dashboard' }
          : undefined }],
  })),
  {
    path: 'admin', loadComponent: () => import('./layout/client-layout.component').then(m => m.ClientLayoutComponent), canActivate: [authGuard, permissionGuard],
    data: { role: 'administrateur' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./features/admin/admin-page.component').then(m => m.AdminPageComponent), canActivate: [permissionGuard], data: { section: 'dashboard', permission: 'UC-060' } },
      { path: 'credits', pathMatch: 'full', redirectTo: '/credits' },
      { path: 'utilisateurs', loadComponent: () => import('./features/admin/admin-page.component').then(m => m.AdminPageComponent), canActivate: [permissionGuard], data: { section: 'users', permission: 'UC-062' } },
      { path: 'roles', loadComponent: () => import('./features/admin/admin-page.component').then(m => m.AdminPageComponent), canActivate: [permissionGuard], data: { section: 'roles', permission: 'UC-064' } },
      { path: 'types-credits', loadComponent: () => import('./features/admin/credit-catalog-page.component').then(m => m.CreditCatalogPageComponent), canActivate: [permissionGuard], data: { catalogSection: 'products', permission: 'UC-065' } },
      { path: 'pieces-requises', loadComponent: () => import('./features/admin/credit-catalog-page.component').then(m => m.CreditCatalogPageComponent), canActivate: [permissionGuard], data: { catalogSection: 'documents', permission: 'UC-066' } },
      { path: 'habilitations', loadComponent: () => import('./features/admin/admin-page.component').then(m => m.AdminPageComponent), canActivate: [permissionGuard], data: { section: 'authorizations', permission: 'UC-067' } },
      { path: 'parametres', loadComponent: () => import('./features/admin/admin-page.component').then(m => m.AdminPageComponent), canActivate: [permissionGuard], data: { section: 'parameters', permission: 'UC-068' } },
      { path: 'audit', loadComponent: () => import('./features/admin/admin-page.component').then(m => m.AdminPageComponent), canActivate: [permissionGuard], data: { section: 'audit', permission: 'UC-069' } },
      { path: 'assurances', loadComponent: () => import('./features/admin/insurance-rates-page.component').then(m => m.InsuranceRatesPageComponent), canActivate: [permissionGuard], data: { permission: 'UC-070' } },
    ],
  },
];
