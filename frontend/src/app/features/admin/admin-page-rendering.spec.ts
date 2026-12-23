import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideZoneChangeDetection } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { API_BASE_URL } from '../../app.config';
import { routes } from '../../app.routes';

describe('admin pages HTTP rendering', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let authenticated = true;
  let currentUser: AuthService['user'];

  beforeEach(async () => {
    currentUser = { id: 1, email: 'admin@example.test', fullName: 'Admin de test', role: 'administrateur', permissions: ['UC-060', 'UC-062', 'UC-064', 'UC-065', 'UC-066', 'UC-067', 'UC-068', 'UC-069'] };
    const auth = jasmine.createSpyObj<AuthService>('AuthService', ['ensureSession', 'landingPath', 'hasPermission']);
    auth.ensureSession.and.callFake(() => of(authenticated));
    auth.hasPermission.and.callFake(permission => currentUser?.permissions.includes(permission) ?? false);
    Object.defineProperty(auth, 'user', { get: () => currentUser });

    await TestBed.configureTestingModule({
      providers: [
        provideZoneChangeDetection({ eventCoalescing: true }), provideRouter(routes),
        provideHttpClient(), provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:8080/api/v1' },
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  it('renders server responses in the DOM for all six sections while navigating', async () => {
    const checks: Array<{ path: string; endpoint: string; body: unknown; visible: string }> = [
      { path: '/admin/dashboard', endpoint: '/dashboard', body: { totalUsers: 14, activeUsers: 12, inactiveUsers: 2, usersByRole: { ADMINISTRATEUR: 1 }, recentActivity: [] }, visible: '14' },
      { path: '/admin/utilisateurs', endpoint: '/utilisateurs', body: { content: [{ id: 8, email: 'conseiller@example.test', fullName: 'Conseiller réel', roleCode: 'CONSEILLER', active: true, mustChangePassword: false, version: 'v1', createdAt: '2026-01-01T10:00:00Z' }], totalElements: 1, totalPages: 1, number: 0, size: 20 }, visible: 'conseiller@example.test' },
      { path: '/admin/roles', endpoint: '/roles/permissions', body: [{ roleCode: 'ANALYSTE', displayName: 'Analyste', domains: [{ domainCode: 'DOSSIERS', permissions: [{ permissionCode: 'UC-021', description: 'Consulter les dossiers', assigned: true }] }] }], visible: 'UC-021' },
      { path: '/admin/habilitations', endpoint: '/habilitations', body: [{ id: 3, roleCode: 'RESPONSABLE', minAmount: '1000.00', maxAmount: '25000.00', currencyCode: 'MAD', canValidate: true, active: true, effectiveFrom: '2026-01-01T00:00:00Z', effectiveTo: null, changeReason: null, version: 'v1' }], visible: '25' },
      { path: '/admin/parametres', endpoint: '/parametres', body: [{ parameterKey: 'SESSION_TIMEOUT', valueType: 'INTEGER', value: '30', description: 'Durée de session', version: 1, changedAt: '2026-01-01T10:00:00Z' }], visible: 'SESSION_TIMEOUT' },
      { path: '/admin/audit', endpoint: '/audit', body: { content: [{ id: 11, actorUserId: 1, actorEmail: 'admin@example.test', actionCode: 'USER_UPDATED', entityType: 'USER', entityReference: '8', occurredAt: '2026-01-01T10:00:00Z', correlationId: 'c-1' }], totalElements: 1, totalPages: 1, number: 0, size: 20 }, visible: 'USER_UPDATED' },
    ];

    for (const check of checks) {
      await harness.navigateByUrl(check.path);
      const request = http.expectOne(req => req.url.endsWith(check.endpoint));
      request.flush(check.body as object);
      await harness.fixture.whenStable();
      harness.fixture.detectChanges();
      if (check.path === '/admin/roles') {
        [...harness.fixture.nativeElement.querySelectorAll('button')].find((button: HTMLButtonElement) =>
          button.textContent?.includes('Gérer les permissions'))?.click();
        harness.fixture.detectChanges();
      }
      expect(harness.fixture.nativeElement.textContent).toContain(check.visible, check.path);
      expect(harness.fixture.nativeElement.textContent).not.toContain('Chargement des données');
    }
    expect(TestBed.inject(Router).url).toBe('/admin/audit');
  });

  it('ends loading and renders an API error or an empty state', async () => {
    await harness.navigateByUrl('/admin/habilitations');
    http.expectOne(req => req.url.endsWith('/habilitations')).flush([], { status: 200, statusText: 'OK' });
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    expect(harness.fixture.nativeElement.textContent).toContain('Aucune habilitation financière');
    expect(harness.fixture.nativeElement.textContent).not.toContain('Chargement des données');

    await harness.navigateByUrl('/admin/parametres');
    http.expectOne(req => req.url.endsWith('/parametres')).flush({ message: 'Indisponible' }, { status: 503, statusText: 'Unavailable' });
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    expect(harness.fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('service est momentanément indisponible');
    expect(harness.fixture.nativeElement.textContent).not.toContain('Chargement des données');
  });

  it('renders credit products and required documents from their HTTP APIs', async () => {
    const product = { code: 'DEMO_AUTO', label: 'Crédit automobile démo', familyCode: 'AUTO', annualRate: '5.500000',
      minAmount: '10000.00', maxAmount: '800000.00', minDurationMonths: 12, maxDurationMonths: 84,
      active: true, version: 1, changedAt: '2026-01-01T00:00:00Z' };
    const demoProducts = [product,
      { ...product, code: 'DEMO_IMMOBILIER', label: 'Crédit immobilier démo', familyCode: 'IMMOBILIER', annualRate: '4.500000' },
      { ...product, code: 'DEMO_CONSO', label: 'Crédit consommation démo', familyCode: 'CONSOMMATION', annualRate: '6.000000' },
      { ...product, code: 'DEMO_PRO', label: 'Crédit professionnel démo', familyCode: 'PROFESSIONNEL', annualRate: '7.000000' },
    ];
    await harness.navigateByUrl('/admin/types-credits');
    http.expectOne(req => req.url.endsWith('/types-credits')).flush(demoProducts);
    await harness.fixture.whenStable(); harness.fixture.detectChanges();
    for (const demoProduct of demoProducts) expect(harness.fixture.nativeElement.textContent).toContain(demoProduct.code);
    expect(harness.fixture.nativeElement.textContent).toContain('Crédit automobile démo');
    expect(harness.fixture.nativeElement.textContent).toContain('5.500000 %');
    expect(harness.fixture.nativeElement.textContent).toContain('Version');
    const detailButton = [...harness.fixture.nativeElement.querySelectorAll('tr')]
      .find((row: HTMLTableRowElement) => row.textContent?.includes('DEMO_AUTO'))
      ?.querySelector('button') as HTMLButtonElement;
    detailButton.click();
    await harness.fixture.whenStable();
    http.expectOne(req => req.url.endsWith('/types-credits/DEMO_AUTO')).flush(product);
    await harness.fixture.whenStable(); harness.fixture.detectChanges();
    expect(harness.fixture.nativeElement.textContent).toContain('Enregistrer une nouvelle version');
    expect(harness.fixture.nativeElement.querySelector('input[formControlName="annualRate"]')?.value).toBe('5.500000');
    const productLabel = harness.fixture.nativeElement.querySelector('input[formControlName="label"]') as HTMLInputElement;
    productLabel.value = 'Produit automobile révisé'; productLabel.dispatchEvent(new Event('input'));
    [...harness.fixture.nativeElement.querySelectorAll('button')].find((button: HTMLButtonElement) =>
      button.textContent?.includes('Enregistrer une nouvelle version'))?.click();
    const updateProduct = http.expectOne(req => req.method === 'PUT' && req.url.endsWith('/types-credits/DEMO_AUTO'));
    expect(updateProduct.request.body.expectedVersion).toBe(1);
    const updatedProduct = { ...product, label: 'Produit automobile révisé', version: 2 };
    updateProduct.flush(updatedProduct);
    await harness.fixture.whenStable();
    http.expectOne(req => req.method === 'GET' && req.url.endsWith('/types-credits')).flush([updatedProduct]);
    await harness.fixture.whenStable(); harness.fixture.detectChanges();
    expect(harness.fixture.nativeElement.textContent).toContain('Nouvelle version du produit enregistrée');

    await harness.navigateByUrl('/admin/pieces-requises');
    http.expectOne(req => req.url.endsWith('/types-credits')).flush(demoProducts);
    const documentsRequest = http.expectOne(req => req.url.endsWith('/DEMO_AUTO/pieces-requises'));
    const initialDocument = { id: 7, productCode: 'DEMO_AUTO', label: 'Justificatif de revenus', required: true, displayOrder: 0, active: true, version: 1 };
    const optionalDocument = { id: 8, productCode: 'DEMO_AUTO', label: 'Justificatif d’apport', required: false, displayOrder: 1, active: true, version: 1 };
    documentsRequest.flush([initialDocument, optionalDocument]);
    await harness.fixture.whenStable(); harness.fixture.detectChanges();
    expect(harness.fixture.nativeElement.textContent).toContain('Justificatif de revenus');
    expect(harness.fixture.nativeElement.textContent).toContain('Obligatoire');
    expect(harness.fixture.nativeElement.textContent).toContain('Facultative');
    expect(harness.fixture.nativeElement.querySelector('[role="status"]')).toBeNull();
    [...harness.fixture.nativeElement.querySelectorAll('button')].find((button: HTMLButtonElement) =>
      button.textContent?.includes('Ajouter une pièce'))?.click();
    await harness.fixture.whenStable(); harness.fixture.detectChanges();
    const documentLabel = harness.fixture.nativeElement.querySelector('input[formControlName="label"]') as HTMLInputElement;
    documentLabel.value = 'Justificatif modifié'; documentLabel.dispatchEvent(new Event('input'));
    harness.fixture.nativeElement.querySelector('form.edit')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const addDocument = http.expectOne(req => req.method === 'PUT' && req.url.endsWith('/DEMO_AUTO/pieces-requises'));
    expect(addDocument.request.body).toEqual([jasmine.objectContaining({ id: null, label: 'Justificatif modifié', expectedVersion: null })]);
    addDocument.flush([{ ...initialDocument, id: 8, label: 'Justificatif modifié' }]);
    await harness.fixture.whenStable(); harness.fixture.detectChanges();
    expect(harness.fixture.nativeElement.textContent).toContain('Référentiel des pièces mis à jour');
    expect(harness.fixture.nativeElement.textContent).toContain('Justificatif modifié');
  });
});
