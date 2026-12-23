import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { API_BASE_URL } from '../../app.config';
import { AuthService } from '../../core/auth/auth.service';
import { Delinquency } from '../../core/services/post-disbursement-api.service';
import { ImpayesWorkspaceComponent } from './impayes-workspace.component';

describe('ImpayesWorkspaceComponent', () => {
  const base = 'http://test/api/v1';
  let fixture: ComponentFixture<ImpayesWorkspaceComponent>;
  let http: HttpTestingController;
  let currentRole: 'conseiller' | 'analyste' | 'responsable' | 'administrateur' = 'conseiller';
  let permissions = new Set<string>(['UC-043', 'UC-044']);

  const sampleDelinquency = (overrides: Partial<Delinquency> = {}): Delinquency => ({
    id: 10,
    installmentId: 45,
    installmentNumber: 2,
    creditReference: 'CRD-2',
    applicationReference: 'APP-2',
    clientName: 'Client Test',
    dueDate: '2026-11-15',
    daysLate: 35,
    level: 'RETARD_30',
    status: 'OUVERT',
    principalRemaining: 500,
    interestRemaining: 20,
    actions: [{ id: 1, actionType: 'RELANCE', reason: 'Appel client', occurredAt: '2026-12-01T10:00:00Z' }],
    ...overrides,
  });

  beforeEach(async () => {
    currentRole = 'conseiller';
    permissions = new Set(['UC-043', 'UC-044']);
    await TestBed.configureTestingModule({
      imports: [ImpayesWorkspaceComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: base },
        {
          provide: AuthService,
          useValue: {
            get user() { return { role: currentRole }; },
            hasPermission: (p: string) => permissions.has(p),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ImpayesWorkspaceComponent);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('computes real KPIs, renders table, and keeps table headers on empty state', () => {
    fixture.detectChanges();
    http.expectOne(`${base}/impayes?includeClosed=false`).flush([
      sampleDelinquency(),
      sampleDelinquency({ installmentId: 46, creditReference: 'CRD-3', clientName: 'Autre Client', daysLate: 95, status: 'EN_COURS', principalRemaining: 1000, interestRemaining: 50 }),
    ]);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Impayés et recouvrement');
    expect(text).toContain('1,570.00 MAD');
    expect(fixture.componentInstance.kpis.creditsCount).toBe(2);
    expect(fixture.componentInstance.kpis.late30).toBe(2);
    expect(fixture.componentInstance.kpis.late90).toBe(1);

    // Filter to non-matching search -> table headers remain and empty state appears
    fixture.componentInstance.debouncedQuery = 'inconnu';
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('th').length).toBeGreaterThan(5);
    expect(fixture.nativeElement.textContent).toContain('Aucun impayé');
    expect(fixture.nativeElement.textContent).toContain('Aucune échéance en retard dans votre périmètre.');
  });

  it('debounces text search by 350ms and reloads when includeClosed changes', fakeAsync(() => {
    fixture.detectChanges();
    http.expectOne(`${base}/impayes?includeClosed=false`).flush([sampleDelinquency()]);
    fixture.detectChanges();

    fixture.componentInstance.onSearchInput('CRD-999');
    tick(200);
    expect(fixture.componentInstance.debouncedQuery).toBe('');
    tick(200);
    expect(fixture.componentInstance.debouncedQuery).toBe('crd-999');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aucun impayé');

    fixture.componentInstance.onIncludeClosedChange(true);
    http.expectOne(`${base}/impayes?includeClosed=true`).flush([]);
  }));

  it('opens detail tabs and submits collection action modal for authorized roles, while hiding actions for analyst', () => {
    currentRole = 'analyste';
    permissions = new Set(['UC-043']);
    fixture.detectChanges();
    http.expectOne(`${base}/impayes?includeClosed=false`).flush([sampleDelinquency()]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.primary-icon')).toBeNull();

    // Switch to conseiller with UC-044
    currentRole = 'conseiller';
    permissions = new Set(['UC-043', 'UC-044']);
    fixture.detectChanges();

    const item = fixture.componentInstance.delinquencies[0];
    fixture.componentInstance.openDetail(item);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Informations générales');
    expect(fixture.nativeElement.textContent).toContain('Historique');

    fixture.componentInstance.openActionModal(item);
    fixture.componentInstance.actionKind = 'MISE_EN_DEMEURE';
    fixture.componentInstance.actionReason = 'Relance téléphonique sans réponse';
    fixture.componentInstance.submitAction();

    const post = http.expectOne(`${base}/impayes/10/actions`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ actionType: 'MISE_EN_DEMEURE', reason: 'Relance téléphonique sans réponse' });
    post.flush({});

    http.expectOne(`${base}/impayes?includeClosed=false`).flush([sampleDelinquency()]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Action de recouvrement enregistrée.');
  });
});

