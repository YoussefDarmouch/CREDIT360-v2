import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { API_BASE_URL } from '../../app.config';
import { SimulationDetailPageComponent } from './simulation-detail-page.component';

describe('SimulationDetailPageComponent', () => {
  let fixture: ComponentFixture<SimulationDetailPageComponent>;
  let http: HttpTestingController;
  const base = 'http://localhost:8080/api/v1';

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SimulationDetailPageComponent],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: base },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '58' }) } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(SimulationDetailPageComponent);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the authorized simulation and renders its financial detail without technical owner ids', () => {
    fixture.detectChanges();
    const request = http.expectOne(`${base}/simulations/58`);
    expect(request.request.method).toBe('GET');
    request.flush(simulation);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('h1')?.textContent).toContain('Automobile démo');
    expect(page.textContent).toContain('Mensualité estimée');
    expect(page.textContent).toContain('3015.55 MAD');
    expect(page.textContent).toContain('100000.00 MAD');
    expect(page.textContent).toContain('5.500000 %');
    expect(page.textContent).toContain('Éligibilité indicative');
    expect(page.textContent).not.toContain('41');
    expect(page.querySelector('a[href="/simulations"]')?.textContent).toContain('Retour aux simulations');
  });

  it('shows a non-disclosing message when the simulation is unavailable in the current user scope', () => {
    fixture.detectChanges();
    http.expectOne(`${base}/simulations/58`).flush({ code: 'SIMULATION_NOT_FOUND' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Simulation introuvable ou inaccessible.');
  });
});

const simulation = {
  id: 58, clientId: 41, applicationId: null, productCode: 'DEMO_AUTO', productLabel: 'Automobile démo',
  principalAmount: '100000.00', durationMonths: 36, annualRate: '5.500000', monthlyIncome: '10000.00',
  monthlyCharges: '500.00', monthlyPayment: '3015.55', totalCost: '108559.80', interestCost: '8559.80',
  debtRatio: '35.155500', eligible: true, ineligibilityReason: null, createdAt: '2026-12-05T12:00:00Z',
};
