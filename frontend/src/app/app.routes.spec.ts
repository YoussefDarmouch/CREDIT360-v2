import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { AuthService } from './core/auth/auth.service';
import { AdminApiService } from './core/services/admin-api.service';
import { API_BASE_URL } from './app.config';
import { routes } from './app.routes';

describe('application routing', () => {
  let harness: RouterTestingHarness;
  let auth: jasmine.SpyObj<AuthService>;
  let currentUser: AuthService['user'];
  let authenticated: boolean;

  beforeEach(async () => {
    authenticated = false;
    currentUser = null;
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['ensureSession', 'landingPath', 'hasPermission']);
    auth.ensureSession.and.callFake(() => of(authenticated));
    auth.landingPath.and.callFake(() => currentUser ? `/home/${currentUser.role}` : '/login');
    auth.hasPermission.and.callFake((permission: string) => currentUser?.permissions.includes(permission) ?? false);
    const adminApi = jasmine.createSpyObj<AdminApiService>('AdminApiService', ['dashboard', 'users']);
    adminApi.dashboard.and.returnValue(of({ totalUsers: 0, activeUsers: 0, inactiveUsers: 0, usersByRole: {}, recentActivity: [] }));
    adminApi.users.and.returnValue(of({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 }));
    Object.defineProperty(auth, 'user', { get: () => currentUser });

    await TestBed.configureTestingModule({
      providers: [
        provideRouter(routes), provideHttpClient(), provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:8080/api/v1' },
        { provide: AuthService, useValue: auth }, { provide: AdminApiService, useValue: adminApi },
      ],
    }).compileComponents();
    harness = await RouterTestingHarness.create();
  });

  it('constructs the real Router configuration without NG04014 and renders public routes', async () => {
    await harness.navigateByUrl('/login');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Bienvenue');
    expect(auth.ensureSession).not.toHaveBeenCalled();

    await harness.navigateByUrl('/forgot-password');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Mot de passe oublié');
    await harness.navigateByUrl('/reset-password?token=test-token');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('nouveau mot de passe');
    await harness.navigateByUrl('/forbidden');
    expect(harness.routeNativeElement?.textContent).toContain('403');
  });

  it('redirects an unauthenticated root request to login', async () => {
    await harness.navigateByUrl('/');

    expect(TestBed.inject(Router).url).toBe('/login');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Bienvenue');
    expect(auth.ensureSession).toHaveBeenCalled();
  });

  it('redirects an authenticated root request to the signed-in role home', async () => {
    authenticated = true;
    currentUser = { ...user('responsable'), permissions: ['UC-060'] };

    await harness.navigateByUrl('/');

    expect(TestBed.inject(Router).url).toBe('/home/responsable');
    expect(harness.routeNativeElement?.textContent).toContain('Espace RESPONSABLE');
  });

  it('allows the guarded home route for each authenticated role', async () => {
    const roles = ['conseiller', 'analyste', 'responsable', 'administrateur'] as const;
    authenticated = true;
    const http = TestBed.inject(HttpTestingController);

    for (const role of roles) {
      currentUser = { ...user(role), permissions: ['UC-060'] };
      await harness.navigateByUrl(`/home/${role}`);
      if (role === 'analyste' || role === 'responsable') {
        http.expectOne('http://localhost:8080/api/v1/analyses/dashboard')
          .flush({ unassigned: 0, assignedToMe: 0, awaitingComplement: 0, dossiersByStatus: {} });
      }
      expect(harness.routeNativeElement?.querySelector('.workspace-sidebar nav')).not.toBeNull();
      expect(harness.routeNativeElement?.textContent).toContain(`Espace ${role.toLocaleUpperCase('fr-FR')}`);
    }
  });

  it('provides contextual breadcrumbs and accessible compact and mobile navigation controls', async () => {
    authenticated = true;
    currentUser = { ...user('conseiller'), permissions: ['UC-060', 'UC-008'] };
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/home/conseiller');
    http.expectOne('http://localhost:8080/api/v1/dashboard').flush({ accessibleClients: 0, totalApplications: 0, applicationsByStatus: {}, recentlyUpdated: [] });
    harness.detectChanges();

    const page = harness.routeNativeElement!;
    expect(page.querySelector('.breadcrumbs')?.textContent).toContain('Pilotage');
    const compact = page.querySelector('.sidebar-collapse-toggle') as HTMLButtonElement;
    expect(compact.closest('.sidebar-brand-row')).not.toBeNull();
    compact.click(); harness.detectChanges();
    expect(page.querySelector('.workspace-shell')?.classList.contains('compact')).toBeTrue();
    expect(compact.getAttribute('aria-expanded')).toBe('false');

    const mobile = page.querySelector('.mobile-menu-toggle') as HTMLButtonElement;
    mobile.click(); harness.detectChanges();
    expect(mobile.getAttribute('aria-expanded')).toBe('true');
    expect(page.querySelector('#workspace-navigation')).not.toBeNull();
  });

  it('redirects the legacy administrator credit URL to the canonical credit portfolio', async () => {
    authenticated = true;
    currentUser = { ...user('administrateur'), permissions: ['UC-038', 'UC-060'] };
    await harness.navigateByUrl('/admin/credits');
    expect(TestBed.inject(Router).url).toBe('/credits');
    TestBed.inject(HttpTestingController).expectOne('http://localhost:8080/api/v1/credits').flush([]);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('c360-credit-portfolio')).not.toBeNull();
  });

  it('keeps one administrator sidebar across administration and simulations routes', async () => {
    authenticated = true;
    currentUser = { ...user('administrateur'), permissions: ['UC-010', 'UC-060', 'UC-062', 'UC-064', 'UC-065', 'UC-066', 'UC-067', 'UC-068', 'UC-069', 'UC-070'] };
    const http = TestBed.inject(HttpTestingController);

    await harness.navigateByUrl('/admin/utilisateurs');
    harness.detectChanges();
    let sidebar = harness.routeNativeElement!.querySelector('.workspace-sidebar nav')!;
    const menuBefore = Array.from(sidebar.querySelectorAll('a')).map(link => `${link.getAttribute('href')}:${link.textContent?.trim()}`);
    expect(harness.routeNativeElement?.querySelector('c360-admin-layout')).toBeNull();
    expect(sidebar.textContent).toContain('Utilisateurs');
    expect(sidebar.querySelector('a.active')?.getAttribute('href')).toBe('/admin/utilisateurs');

    await harness.navigateByUrl('/simulations');
    http.expectOne('http://localhost:8080/api/v1/types-credits').flush([]);
    http.expectOne('http://localhost:8080/api/v1/simulations?page=0&size=20').flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 });
    harness.detectChanges();
    sidebar = harness.routeNativeElement!.querySelector('.workspace-sidebar nav')!;
    const menuAfter = Array.from(sidebar.querySelectorAll('a')).map(link => `${link.getAttribute('href')}:${link.textContent?.trim()}`);
    expect(menuAfter).toEqual(menuBefore);
    expect(sidebar.querySelector('a.active')?.getAttribute('href')).toBe('/simulations');
    expect(harness.routeNativeElement?.querySelector('.workspace-sidebar')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('.admin-sidebar')).toBeNull();
  });

  it('opens a dedicated simulation detail page under the existing UC-010 route guard', async () => {
    authenticated = true;
    currentUser = { ...user('analyste'), permissions: ['UC-010'] };
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/simulations/58');
    http.expectOne({ method: 'GET', url: 'http://localhost:8080/api/v1/simulations/58' }).flush({
      id: 58, clientId: null, applicationId: null, productCode: 'DEMO_AUTO', productLabel: 'Automobile démo',
      principalAmount: '100000.00', durationMonths: 36, annualRate: '5.500000', monthlyIncome: '10000.00',
      monthlyCharges: '500.00', monthlyPayment: '3015.55', totalCost: '108559.80', interestCost: '8559.80',
      debtRatio: '35.155500', eligible: true, ineligibilityReason: null, createdAt: '2026-12-05T12:00:00Z',
    });
    harness.detectChanges();

    expect(harness.routeNativeElement?.querySelector('c360-simulation-detail-page')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Automobile démo');
    expect(harness.routeNativeElement?.querySelector('.breadcrumbs')?.textContent).toContain('Détail de la simulation');
    expect(harness.routeNativeElement?.querySelector('.workspace-sidebar a.active')?.getAttribute('href')).toBe('/simulations');
  });

  it('renders analyst dashboard data and navigates to the permission-gated work queue', async () => {
    authenticated = true;
    currentUser = { ...user('analyste'), permissions: ['UC-060', 'UC-020', 'UC-021'] };
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/home/analyste');
    http.expectOne('http://localhost:8080/api/v1/analyses/dashboard')
      .flush({ unassigned: 3, assignedToMe: 1, awaitingComplement: 0, dossiersByStatus: { EN_ANALYSE: 3, EN_COURS: 1 } });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Dossiers non affectés');
    expect(harness.routeNativeElement?.textContent).toContain('3');
    const link = harness.routeNativeElement?.querySelector('a[href="/analyses/a-traiter"]') as HTMLAnchorElement;
    expect(link?.textContent).toContain('Dossiers à traiter');
    link.click();
    await harness.fixture.whenStable(); harness.detectChanges();
    http.expectOne('http://localhost:8080/api/v1/analyses/a-traiter?page=0&size=20')
      .flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 });
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/analyses/a-traiter');
    expect(harness.routeNativeElement?.textContent).toContain('Aucun dossier à afficher');
  });

  it('builds analyst and responsible menus from role configuration and effective permissions', async () => {
    authenticated = true;
    currentUser = { ...user('analyste'), permissions: ['UC-060', 'UC-020', 'UC-028'] };
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/home/analyste');
    http.expectOne('http://localhost:8080/api/v1/analyses/dashboard')
      .flush({ unassigned: 0, assignedToMe: 0, awaitingComplement: 0, dossiersByStatus: {} });
    harness.detectChanges();
    let menu = harness.routeNativeElement!.querySelector('.workspace-sidebar nav')!;
    expect(menu.textContent).toContain('Instruction');
    expect(menu.textContent).toContain('Dossiers à traiter');
    expect(menu.textContent).toContain('Mes dossiers affectés');
    expect(menu.textContent).toContain('Décisions en attente');
    expect(menu.textContent).not.toContain('Clients');
    expect(menu.textContent).not.toContain('Simulations');

    currentUser = { ...user('responsable'), permissions: ['UC-060', 'UC-020'] };
    await harness.navigateByUrl('/home/responsable');
    http.expectOne('http://localhost:8080/api/v1/analyses/dashboard')
      .flush({ unassigned: 0, assignedToMe: 0, awaitingComplement: 0, dossiersByStatus: {} });
    harness.detectChanges();
    menu = harness.routeNativeElement!.querySelector('.workspace-sidebar nav')!;
    expect(menu.textContent).toContain('Supervision');
    expect(menu.textContent).toContain('File à superviser');
    expect(menu.textContent).not.toContain('Décisions à examiner');
    expect(menu.textContent).not.toContain('Clients');
  });

  it('opens the unified dossier detail from the responsible decision queue and shows contract actions only with effective permissions', async () => {
    authenticated = true;
    currentUser = { ...user('responsable'), permissions: ['UC-013', 'UC-023', 'UC-028', 'UC-034', 'UC-036'] };
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/analyses/dossier/APP-77?from=decisions');
    http.expectOne('http://localhost:8080/api/v1/analyses/dossiers/APP-77').flush(dossierDetail('ACCEPTE'));
    harness.detectChanges();
    const contractTab = Array.from(harness.routeNativeElement!.querySelectorAll('c360-dossier-detail-sections button[role="tab"]')).find(button => button.textContent?.includes('Contrat')) as HTMLButtonElement;
    contractTab.click();
    harness.detectChanges();
    http.expectOne('http://localhost:8080/api/v1/dossiers/APP-77/signatures').flush({
      contractDocumentId: 41, contractRevision: 2, contractSha256: 'a'.repeat(64), allSigned: false,
      signers: [{ signerType: 'CLIENT', signed: false, signedAt: null }, { signerType: 'CONSEILLER', signed: true, signedAt: '2026-12-05T10:00:00Z' }, { signerType: 'RESPONSABLE', signed: false, signedAt: null }],
    });
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('#dossier-contract')).not.toBeNull();
    const clientStep = Array.from(page.querySelectorAll('c360-signature-stepper li')).find(li => li.textContent?.includes('Client'));
    expect(clientStep?.textContent).toContain('En attente');
    expect(page.querySelector('c360-dossier-detail-sections button[role="tab"][aria-selected="true"]')?.textContent).toContain('Contrat / signatures');
    expect((page.querySelector('.heading a') as HTMLAnchorElement).getAttribute('href')).toBe('/analyses/decisions');
  });

  it('does not render contract or signature controls when effective permissions are absent', async () => {
    authenticated = true;
    currentUser = { ...user('responsable'), permissions: ['UC-023'] };
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/analyses/dossier/APP-78');
    http.expectOne('http://localhost:8080/api/v1/analyses/dossiers/APP-78').flush(dossierDetail('ACCEPTE'));
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('#dossier-contract')).toBeNull();
    expect(Array.from(page.querySelectorAll('c360-dossier-detail-sections button[role="tab"]')).some(button => button.textContent?.includes('Contrat'))).toBeFalse();
    http.expectNone('http://localhost:8080/api/v1/dossiers/APP-78/signatures');
  });

  it('keeps the advisor dossier detail on its counselor route and exposes the shared contract section by permission', async () => {
    authenticated = true;
    currentUser = { ...user('conseiller'), permissions: ['UC-012', 'UC-013', 'UC-034', 'UC-036', 'UC-060'] };
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/dossiers/ADV-12');
    http.expectOne('http://localhost:8080/api/v1/dossiers/ADV-12').flush(dossierDetail('ACCEPTE'));
    harness.detectChanges();
    const contractTab = Array.from(harness.routeNativeElement!.querySelectorAll('c360-dossier-detail-sections button[role="tab"]')).find(button => button.textContent?.includes('Contrat')) as HTMLButtonElement;
    contractTab.click();
    harness.detectChanges();
    http.expectOne('http://localhost:8080/api/v1/dossiers/ADV-12/signatures').flush({
      contractDocumentId: 42, contractRevision: 1, contractSha256: 'c'.repeat(64), allSigned: false,
      signers: [{ signerType: 'CLIENT', signed: false, signedAt: null }, { signerType: 'CONSEILLER', signed: false, signedAt: null }, { signerType: 'RESPONSABLE', signed: false, signedAt: null }],
    });
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('#dossier-contract')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('c360-dossier-detail-sections button[role="tab"][aria-selected="true"]')?.textContent).toContain('Contrat / signatures');

    currentUser = { ...user('analyste'), permissions: ['UC-012', 'UC-013'] };
    await harness.navigateByUrl('/dossiers/ADV-13');
    expect(TestBed.inject(Router).url).toBe('/dossiers/ADV-13');
    http.expectOne('http://localhost:8080/api/v1/dossiers/ADV-13').flush(dossierDetail('ACCEPTE'));
    harness.detectChanges();
    const analystContractTab = Array.from(harness.routeNativeElement!.querySelectorAll('c360-dossier-detail-sections button[role="tab"]')).find(button => button.textContent?.includes('Contrat')) as HTMLButtonElement;
    analystContractTab.click();
    harness.detectChanges();
    http.expectOne('http://localhost:8080/api/v1/dossiers/ADV-13/signatures').flush({
      contractDocumentId: 44, contractRevision: 1, contractSha256: 'e'.repeat(64), allSigned: false,
      signers: [{ signerType: 'CLIENT', signed: false, signedAt: null }, { signerType: 'CONSEILLER', signed: false, signedAt: null }, { signerType: 'RESPONSABLE', signed: false, signedAt: null }],
    });
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('#dossier-contract')).not.toBeNull();
  });

  it('keeps the analyst in the instruction detail route and provides the contract section', async () => {
    authenticated = true;
    currentUser = { ...user('analyste'), permissions: ['UC-013', 'UC-020', 'UC-023'] };
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/analyses/dossier/APP-79?from=a-traiter');
    http.expectOne('http://localhost:8080/api/v1/analyses/dossiers/APP-79').flush(dossierDetail('ACCEPTE'));
    harness.detectChanges();
    const contractTab = Array.from(harness.routeNativeElement!.querySelectorAll('c360-dossier-detail-sections button[role="tab"]')).find(button => button.textContent?.includes('Contrat')) as HTMLButtonElement;
    contractTab.click();
    harness.detectChanges();
    http.expectOne('http://localhost:8080/api/v1/dossiers/APP-79/signatures').flush({
      contractDocumentId: 43, contractRevision: 1, contractSha256: 'd'.repeat(64), allSigned: false,
      signers: [{ signerType: 'CLIENT', signed: false, signedAt: null }, { signerType: 'CONSEILLER', signed: false, signedAt: null }, { signerType: 'RESPONSABLE', signed: false, signedAt: null }],
    });
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('#dossier-contract')).not.toBeNull();
    expect((harness.routeNativeElement?.querySelector('.heading a') as HTMLAnchorElement).getAttribute('href')).toBe('/analyses/a-traiter');
  });

  it('renders real recipient notifications and marks one read through its API', async () => {
    authenticated = true;
    currentUser = { ...user('responsable'), permissions: ['UC-060', 'UC-058', 'UC-059'] };
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/home/responsable');
    http.expectOne('http://localhost:8080/api/v1/analyses/dashboard')
      .flush({ unassigned: 0, assignedToMe: 0, awaitingComplement: 0, dossiersByStatus: {} });
    http.expectOne('http://localhost:8080/api/v1/notifications?page=0&size=10')
      .flush({ content: [{ id: 17, applicationId: 4, title: 'Décision à instruire', message: 'Un dossier attend votre niveau.', type: 'DECISION_ESCALATED', read: false, createdAt: '2026-12-05T12:00:00Z', readAt: null }], totalElements: 1, totalPages: 1, number: 0, size: 10 });
    http.expectOne('http://localhost:8080/api/v1/notifications/unread-count').flush({ unreadCount: 1 });
    harness.detectChanges();
    const button = harness.routeNativeElement?.querySelector('c360-workflow-notifications button.trigger') as HTMLButtonElement;
    expect(button.textContent).toContain('1');
    button.click(); harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Décision à instruire');
    (harness.routeNativeElement?.querySelector('.mark') as HTMLButtonElement).click();
    http.expectOne('http://localhost:8080/api/v1/notifications/17/lue').flush({ id: 17, applicationId: 4, title: 'Décision à instruire', message: 'Un dossier attend votre niveau.', type: 'DECISION_ESCALATED', read: true, createdAt: '2026-12-05T12:00:00Z', readAt: '2026-12-05T12:01:00Z' });
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('.count')).toBeNull();
  });

  it('shows the counselor workspace and opens Clients only with effective UC-008', async () => {
    authenticated = true;
    currentUser = { ...user('conseiller'), permissions: ['UC-060', 'UC-007', 'UC-008', 'UC-009'] };

    await harness.navigateByUrl('/home/conseiller');
    harness.detectChanges();

    const workspace = harness.routeNativeElement!;
    expect(workspace.querySelector('.workspace-sidebar nav')?.textContent).toContain('Accueil');
    expect(workspace.querySelector('.workspace-sidebar nav')?.textContent).toContain('Clients');
    expect(workspace.querySelector('.workspace-content router-outlet')).not.toBeNull();
    expect(workspace.textContent).toContain('Mon profil');
    expect(workspace.textContent).toContain('Déconnexion');

    (workspace.querySelector('.workspace-sidebar a[href="/clients"]') as HTMLAnchorElement).click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/clients');
    TestBed.inject(HttpTestingController).expectOne('http://localhost:8080/api/v1/clients?page=0&size=20')
      .flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Aucun client à afficher');

    currentUser = { ...user('conseiller'), permissions: ['UC-060', 'UC-007', 'UC-009'] };
    await harness.navigateByUrl('/home/conseiller');
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('.workspace-sidebar a[href="/clients"]')).toBeNull();
    await harness.navigateByUrl('/clients');
    expect(TestBed.inject(Router).url).toBe('/forbidden');
  });

  it('shows and protects Simulations using effective UC-010', async () => {
    authenticated = true;
    currentUser = { ...user('conseiller'), permissions: ['UC-060', 'UC-010'] };
    await harness.navigateByUrl('/home/conseiller');
    harness.detectChanges();
    const workspace = harness.routeNativeElement!;
    expect(workspace.querySelector('.workspace-sidebar a[href="/simulations"]')?.textContent).toContain('Simulations');
    expect(workspace.querySelector('.workspace-sidebar a[href="/clients"]')).toBeNull();

    (workspace.querySelector('.workspace-sidebar a[href="/simulations"]') as HTMLAnchorElement).click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/simulations');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8080/api/v1/types-credits').flush([]);
    http.expectOne('http://localhost:8080/api/v1/simulations?page=0&size=20')
      .flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Simulations de crédit');

    currentUser = { ...user('conseiller'), permissions: [] };
    await harness.navigateByUrl('/home/conseiller');
    await harness.navigateByUrl('/simulations');
    expect(TestBed.inject(Router).url).toBe('/forbidden');
    http.expectNone('http://localhost:8080/api/v1/types-credits');
  });

  it('shows real counselor dashboard and gates dossier navigation with effective permissions', async () => {
    authenticated = true;
    currentUser = { ...user('conseiller'), permissions: ['UC-060', 'UC-011', 'UC-012', 'UC-013'] };
    await harness.navigateByUrl('/home/conseiller');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8080/api/v1/dashboard').flush({ accessibleClients: 2, totalApplications: 1,
      applicationsByStatus: { A_COMPLETER: 1 }, recentlyUpdated: [] });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Clients accessibles');
    expect(harness.routeNativeElement?.textContent).toContain('Aucun dossier à afficher');
    expect(harness.routeNativeElement?.querySelector('a[href="/dossiers"]')?.textContent).toContain('Mes dossiers');
    expect(harness.routeNativeElement?.querySelector('a[href="/dossiers/nouveau"]')?.textContent).toContain('Créer un dossier');

    await harness.navigateByUrl('/dossiers');
    http.expectOne('http://localhost:8080/api/v1/dossiers?page=0&size=20')
      .flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Aucun dossier ne correspond');

    currentUser = { ...user('conseiller'), permissions: ['UC-060', 'UC-012'] };
    await harness.navigateByUrl('/dossiers/nouveau');
    expect(TestBed.inject(Router).url).toBe('/forbidden');
  });

  it('marks one counselor dossier navigation item active at a time', async () => {
    authenticated = true;
    currentUser = { ...user('conseiller'), permissions: ['UC-060', 'UC-011', 'UC-012'] };
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/home/conseiller');
    http.expectOne('http://localhost:8080/api/v1/dashboard')
      .flush({ accessibleClients: 0, totalApplications: 0, applicationsByStatus: {}, recentlyUpdated: [] });

    await harness.navigateByUrl('/dossiers/nouveau');
    http.expectOne('http://localhost:8080/api/v1/clients?page=0&size=100')
      .flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 100 });
    http.expectOne('http://localhost:8080/api/v1/types-credits').flush([]);
    http.expectOne('http://localhost:8080/api/v1/simulations?page=0&size=100')
      .flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 100 });
    harness.detectChanges();
    let activeLinks = harness.routeNativeElement!.querySelectorAll('.workspace-sidebar nav a.active');
    expect(activeLinks.length).toBe(1);
    expect(activeLinks[0].getAttribute('href')).toBe('/dossiers/nouveau');

    await harness.navigateByUrl('/dossiers');
    http.expectOne('http://localhost:8080/api/v1/dossiers?page=0&size=20')
      .flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 });
    harness.detectChanges();
    activeLinks = harness.routeNativeElement!.querySelectorAll('.workspace-sidebar nav a.active');
    expect(activeLinks.length).toBe(1);
    expect(activeLinks[0].getAttribute('href')).toBe('/dossiers');
  });

  it('opens the accepted dossier filter from the counselor contract shortcut and marks only that link active', async () => {
    authenticated = true;
    currentUser = { ...user('conseiller'), permissions: ['UC-060', 'UC-012'] };
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/home/conseiller');
    http.expectOne('http://localhost:8080/api/v1/dashboard')
      .flush({ accessibleClients: 0, totalApplications: 0, applicationsByStatus: {}, recentlyUpdated: [] });
    harness.detectChanges();
    const shortcut = harness.routeNativeElement!.querySelector('.workspace-sidebar a[href="/dossiers?status=ACCEPTE"]') as HTMLAnchorElement;
    expect(shortcut?.textContent).toContain('Contrats à suivre');
    shortcut.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    http.expectOne('http://localhost:8080/api/v1/dossiers?page=0&size=20&status=ACCEPTE')
      .flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 });
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/dossiers?status=ACCEPTE');
    expect((harness.routeNativeElement?.querySelector('c360-filter-bar select') as HTMLSelectElement).value).toBe('ACCEPTE');
    const active = harness.routeNativeElement!.querySelectorAll('.workspace-sidebar nav a.active');
    expect(active.length).toBe(1);
    expect(active[0].textContent).toContain('Contrats à suivre');
  });

  it('allows analyst insurance consultation using UC-071 while the server-facing screen remains read only', async () => {
    authenticated = true;
    currentUser = { ...user('analyste'), permissions: ['UC-071'] };
    await harness.navigateByUrl('/assurances');
    expect(TestBed.inject(Router).url).toBe('/assurances');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8080/api/v1/assurances/credits').flush([]);
    http.expectOne('http://localhost:8080/api/v1/assurances/types').flush([]);
    http.expectOne('http://localhost:8080/api/v1/assurances').flush([]);
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Assurances emprunteur');
    expect(harness.routeNativeElement?.textContent).toContain('Aucune assurance');
    expect(harness.routeNativeElement?.textContent).not.toContain('Proposer une assurance');
  });

  it('shows recharge simulation to the counselor without exposing request creation', async () => {
    authenticated = true;
    currentUser = { ...user('conseiller'), permissions: ['UC-045'] };
    await harness.navigateByUrl('/recharges');
    const http = TestBed.inject(HttpTestingController);
    http.expectNone('http://localhost:8080/api/v1/recharges');
    http.expectOne('http://localhost:8080/api/v1/recharges/credits').flush([]);
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    expect(page.textContent).toContain('Simuler une recharge');
    (Array.from(page.querySelectorAll('button')).find(button => button.textContent?.includes('Ouvrir le simulateur')) as HTMLButtonElement).click(); harness.detectChanges();
    expect(page.textContent).toContain('Calculer le financement net');
    expect(page.textContent).not.toContain('Enregistrer la demande');
  });

  it('keeps guarantee release routes within counselor, responsible and administrator roles', async () => {
    authenticated = true;
    const http = TestBed.inject(HttpTestingController);
    currentUser = { ...user('analyste'), permissions: ['UC-050'] };
    await harness.navigateByUrl('/mainlevees');
    expect(TestBed.inject(Router).url).toBe('/forbidden');

    for (const role of ['conseiller', 'responsable', 'administrateur'] as const) {
      currentUser = { ...user(role), permissions: ['UC-050', 'UC-060'] };
      await harness.navigateByUrl(`/home/${role}`);
      if (role === 'responsable') {
        http.expectOne('http://localhost:8080/api/v1/analyses/dashboard')
          .flush({ unassigned: 0, assignedToMe: 0, awaitingComplement: 0, dossiersByStatus: {} });
      }
      await harness.navigateByUrl('/mainlevees');
      expect(TestBed.inject(Router).url).toBe('/mainlevees');
      http.expectOne('http://localhost:8080/api/v1/mainlevees').flush([]);
      http.expectOne('http://localhost:8080/api/v1/mainlevees/credits').flush([]);
      harness.detectChanges();
      expect(harness.routeNativeElement?.querySelector('c360-post-disbursement-page')).not.toBeNull();
    }
  });

  it('reserves the insurance rate catalog to administrators with effective UC-070', async () => {
    authenticated = true;
    currentUser = { ...user('analyste'), permissions: ['UC-070'] };
    await harness.navigateByUrl('/admin/assurances');
    expect(TestBed.inject(Router).url).toBe('/forbidden');

    currentUser = { ...user('administrateur'), permissions: ['UC-070'] };
    await harness.navigateByUrl('/admin/assurances');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8080/api/v1/admin/insurance-rates').flush([]);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('c360-insurance-rates-page')).not.toBeNull();
    expect(harness.routeNativeElement?.textContent).toContain('Taux des assurances');
  });

  it('uses AuthGuard for anonymous access and PermissionGuard for role mismatch', async () => {
    await harness.navigateByUrl('/home/conseiller');
    expect(TestBed.inject(Router).url).toBe('/login');

    authenticated = true;
    currentUser = user('analyste');
    await harness.navigateByUrl('/home/conseiller');
    expect(TestBed.inject(Router).url).toBe('/forbidden');
    expect(harness.routeNativeElement?.textContent).toContain('403');
  });

  it('redirects unknown routes through the root decision', async () => {
    await harness.navigateByUrl('/route-inconnue');

    expect(TestBed.inject(Router).url).toBe('/login');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Bienvenue');
  });

  it('opens the administrator dashboard only with its permission', async () => {
    authenticated = true;
    currentUser = { ...user('administrateur'), permissions: ['UC-060'] };
    await harness.navigateByUrl('/admin/dashboard');
    expect(TestBed.inject(Router).url).toBe('/admin/dashboard');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Tableau de bord');
  });

  it('forces an administrator with a temporary password to change it before entering admin pages', async () => {
    authenticated = true;
    currentUser = { ...user('administrateur'), permissions: ['UC-002', 'UC-006'], mustChangePassword: true };
    await harness.navigateByUrl('/admin/dashboard');
    expect(TestBed.inject(Router).url).toBe('/change-password');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Changez votre mot de passe');
  });

  function user(role: NonNullable<AuthService['user']>['role']): NonNullable<AuthService['user']> {
    return { id: 1, email: 'routing@example.test', fullName: 'Utilisateur de test', role, permissions: [] };
  }

  function dossierDetail(status: string) {
    return {
      id: 77, reference: 'APP-77', status, assignedAnalystUserId: 12,
      client: { id: 8, firstName: 'Test', lastName: 'Client', nationalId: 'AB12345' },
      productCode: 'DEMO_AUTO', productLabel: 'Automobile démo', productFamily: 'AUTO',
      requestedAmount: '150000.00', durationMonths: 60, monthlyIncome: '10000.00', monthlyCharges: '1000.00', annualRate: '5.500000',
      minAmount: '10000.00', maxAmount: '800000.00', minDurationMonths: 12, maxDurationMonths: 84, productVersion: 1,
      createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-02T10:00:00Z', version: 'AQID', complete: true,
      missingRequiredRequirementIds: [], requirements: [], analyses: [], complements: [], decisions: [], statusHistory: [],
    };
  }
});
