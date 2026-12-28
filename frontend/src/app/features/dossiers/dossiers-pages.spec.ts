import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZoneChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { API_BASE_URL } from '../../app.config';
import { AdvisorDashboardComponent } from './advisor-dashboard.component';
import { NewApplicationComponent } from './new-application.component';
import { DossiersPageComponent } from './dossiers-page.component';

describe('dossier pages', () => {
  const base = 'http://localhost:8080/api/v1';
  let http: HttpTestingController;
  let auth: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['hasPermission']);
    auth.hasPermission.and.callFake(permission => ['UC-011','UC-012','UC-013','UC-014','UC-015','UC-016','UC-017','UC-018','UC-060'].includes(permission));
    await TestBed.configureTestingModule({
      imports: [AdvisorDashboardComponent, NewApplicationComponent, DossiersPageComponent],
      providers: [provideZoneChangeDetection({ eventCoalescing: true }), provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: base }, { provide: AuthService, useValue: auth }],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('renders dashboard indicators returned by the API and its empty recent state', () => {
    const fixture = TestBed.createComponent(AdvisorDashboardComponent);
    fixture.detectChanges();
    http.expectOne(`${base}/dashboard`).flush({ accessibleClients: 3, totalApplications: 2,
      applicationsByStatus: { A_COMPLETER: 1, EN_ANALYSE: 1 }, recentlyUpdated: [] });
    fixture.detectChanges();
    const html = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(html).toContain('Clients accessibles');
    expect(html).toContain('3');
    expect(html).toContain('Mes dossiers');
    expect(html).toContain('Aucun dossier à afficher');
  });

  it('renders API dossier rows and handles a failed list request without a stuck loader', () => {
    const fixture: ComponentFixture<DossiersPageComponent> = TestBed.createComponent(DossiersPageComponent);
    fixture.detectChanges();
    http.expectOne(`${base}/dossiers?page=0&size=20`).flush({ content: [{ id: 4, reference: 'D-TEST', clientId: 8,
      clientName: 'Client Réel', productCode: 'DEMO_AUTO', productLabel: 'Crédit automobile démo', status: 'A_COMPLETER',
      requestedAmount: 100000, durationMonths: 36, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }],
      totalElements: 1, totalPages: 1, number: 0, size: 20 });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Client Réel');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('D-TEST');

    fixture.componentInstance.search();
    http.expectOne(`${base}/dossiers?page=0&size=20`).flush({ message: 'Service indisponible' }, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Service indisponible');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Chargement des dossiers');
  });

  it('filters compatible unlinked simulations and posts the selected client and simulation', async () => {
    const fixture = TestBed.createComponent(NewApplicationComponent);
    fixture.detectChanges();
    http.expectOne(`${base}/clients?page=0&size=100`).flush({ content: [{ id: 42, nationalId: 'CIN42', firstName: 'Nora', lastName: 'Test' }], totalElements: 1, totalPages: 1, number: 0, size: 100 });
    http.expectOne(`${base}/types-credits`).flush([{ code: 'DEMO_AUTO', label: 'Automobile démo', familyCode: 'AUTO', annualRate: '5.500000', minAmount: '10000.00', maxAmount: '800000.00', minDurationMonths: 12, maxDurationMonths: 84, active: true, version: 1 }]);
    http.expectOne(`${base}/simulations?page=0&size=100`).flush({ content: [
      { id: 5, applicationId: null, clientId: 42, productCode: 'DEMO_AUTO', productLabel: 'Automobile démo', principalAmount: '150000.00', durationMonths: 60, annualRate: '5.500000', monthlyIncome: '10000', monthlyCharges: '1000', monthlyPayment: '2870', totalCost: '172200', interestCost: '22200', debtRatio: '28', eligible: true, ineligibilityReason: null, createdAt: '2026-01-01T00:00:00Z' },
      { id: 6, applicationId: 9, clientId: 42, productCode: 'DEMO_AUTO', productLabel: 'Automobile démo', principalAmount: '150000.00', durationMonths: 60, annualRate: '5.500000', monthlyIncome: '10000', monthlyCharges: '1000', monthlyPayment: '2870', totalCost: '172200', interestCost: '22200', debtRatio: '28', eligible: true, ineligibilityReason: null, createdAt: '2026-01-01T00:00:00Z' },
    ], totalElements: 2, totalPages: 1, number: 0, size: 100 });
    fixture.detectChanges();
    fixture.componentInstance.clientId = 42;
    fixture.detectChanges();
    expect(fixture.componentInstance.compatibleSimulations.map(item => item.id)).toEqual([5]);
    fixture.componentInstance.simulationId = 5;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('150000.00 MAD');
    fixture.componentInstance.create();
    const request = http.expectOne({ method: 'POST', url: `${base}/dossiers` });
    expect(request.request.body).toEqual({ clientId: 42, simulationId: 5, guarantees: [] });
    request.flush({ reference: 'D-NEW' });
    await TestBed.inject(Router).navigateByUrl('/');
    expect(fixture.componentInstance.saving).toBeFalse();
  });

  it('exports dossiers CSV with UC-061 and cancels draft with UC-019', () => {
    Object.defineProperty(auth, 'user', { configurable: true, value: { role: 'conseiller' } });
    auth.hasPermission.and.callFake(permission => ['UC-011', 'UC-012', 'UC-019', 'UC-061'].includes(permission));
    const fixture = TestBed.createComponent(DossiersPageComponent);
    fixture.detectChanges();
    http.expectOne(`${base}/dossiers?page=0&size=20`).flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 });
    fixture.detectChanges();

    const exportBtn = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(b => b.textContent?.includes('Exporter CSV'));
    expect(exportBtn).toBeTruthy();
    exportBtn!.click();
    const exp = http.expectOne(`${base}/rapports/export?type=dossiers&format=csv`);
    expect(exp.request.method).toBe('GET');
    exp.flush(new Blob(['Reference;Client\n'], { type: 'text/csv' }));
    expect(fixture.componentInstance.success).toContain('Export CSV');

    const excelBtn = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(b => b.textContent?.includes('Exporter Excel'));
    expect(excelBtn).toBeTruthy();
    excelBtn!.click();
    const expXlsx = http.expectOne(`${base}/rapports/export?type=dossiers&format=xlsx`);
    expect(expXlsx.request.method).toBe('GET');
    expXlsx.flush(new Blob(['PK'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    expect(fixture.componentInstance.success).toContain('Export Excel');

    fixture.componentInstance.detail = {
      id: 5, reference: 'D-5', status: 'A_COMPLETER', assignedAnalystUserId: null, version: 'v1', client: { id: 1, firstName: 'A', lastName: 'B', nationalId: 'C1' },
      productCode: 'DEMO_AUTO', productLabel: 'Auto', productFamily: 'AUTO', requestedAmount: 10000, durationMonths: 12,
      monthlyIncome: 5000, monthlyCharges: 0, annualRate: 5, minAmount: 1000, maxAmount: 50000, minDurationMonths: 6, maxDurationMonths: 60,
      productVersion: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', complete: false,
      missingRequiredRequirementIds: [], requirements: [], analyses: [], complements: [], decisions: [], statusHistory: [],
    };
    fixture.componentInstance.cancelOpen = true;
    fixture.componentInstance.cancelReason = 'Client désisté';
    fixture.componentInstance.confirmCancel();
    const cancelReq = http.expectOne(`${base}/dossiers/D-5/annuler`);
    expect(cancelReq.request.method).toBe('POST');
    expect(cancelReq.request.headers.get('If-Match')).toBe('"v1"');
    expect(cancelReq.request.body).toEqual({ reason: 'Client désisté' });
    cancelReq.flush({ ...fixture.componentInstance.detail, status: 'ANNULE', version: 'v2' });
    expect(fixture.componentInstance.detail?.status).toBe('ANNULE');
  });
});
