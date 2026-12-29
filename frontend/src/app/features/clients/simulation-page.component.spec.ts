import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZoneChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { API_BASE_URL } from '../../app.config';
import { SimulationPageComponent } from './simulation-page.component';

describe('SimulationPageComponent', () => {
  let fixture: ComponentFixture<SimulationPageComponent>;
  let http: HttpTestingController;
  let auth: jasmine.SpyObj<AuthService>;
  const base = 'http://localhost:8080/api/v1';

  beforeEach(async () => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['hasPermission']);
    auth.hasPermission.and.callFake(permission => permission === 'UC-008' || permission === 'UC-010');
    Object.defineProperty(auth, 'user', { configurable: true, get: () => ({ role: 'conseiller' }) });
    await TestBed.configureTestingModule({
      imports: [SimulationPageComponent],
      providers: [provideZoneChangeDetection({ eventCoalescing: true }), provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: base }, { provide: AuthService, useValue: auth }],
    }).compileComponents();
    fixture = TestBed.createComponent(SimulationPageComponent);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads list and form data, submits once, then links the persisted simulation to its separate detail page', async () => {
    fixture.detectChanges();
    http.expectOne(`${base}/types-credits`).flush([product]);
    http.expectOne(`${base}/clients?page=0&size=100`).flush({ content: [{ id: 41, firstName: 'Samira', lastName: 'El Amrani', nationalId: 'CIN123' }], totalElements: 1, totalPages: 1, number: 0, size: 100 });
    http.expectOne(`${base}/simulations?page=0&size=20`).flush(emptyPage);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.simulation-actions button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.draft = { productCode: 'DEMO_AUTO', clientId: null, principalAmount: '150000' as unknown as number,
      durationMonths: '60' as unknown as number, monthlyIncome: '10000' as unknown as number, monthlyCharges: '1000' as unknown as number };
    fixture.detectChanges();
    expect(root.textContent).toContain('Automobile — démonstration PFE');
    expect(root.textContent).toContain('5.500000 %');
    expect(root.textContent).toContain('10000.00 à 800000.00 MAD');
    expect(root.textContent).toContain('Samira El Amrani');

    expect(fixture.componentInstance.selectedProduct?.code).toBe('DEMO_AUTO');
    expect(fixture.componentInstance.draft.principalAmount as unknown).toBe('150000');
    (root.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const post = http.expectOne({ method: 'POST', url: `${base}/simulations` });
    expect(post.request.body).toEqual({ productCode: 'DEMO_AUTO', clientId: null, principalAmount: 150000,
      durationMonths: 60, monthlyIncome: 10000, monthlyCharges: 1000 });
    post.flush(simulation);
    fixture.detectChanges();
    http.expectOne(`${base}/simulations?page=0&size=20`).flush({ ...emptyPage, content: [simulation], totalElements: 1 });
    fixture.detectChanges();

    expect(root.textContent).toContain('La simulation a été calculée et enregistrée.');
    expect(root.textContent).toContain('Historique des simulations');
    const viewBtn = root.querySelector('button.icon-btn[title="Voir les détails"]') as HTMLButtonElement;
    expect(viewBtn).toBeTruthy();
    viewBtn.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedSimulation?.id).toBe(simulation.id);
    expect(root.textContent).toContain('Résultats');
    expect(root.textContent).toContain('Paramètres');
    expect(root.querySelector('.result')).toBeNull();
  });

  it('shows field-level bounds and does not post an invalid amount or duration', () => {
    fixture.detectChanges();
    http.expectOne(`${base}/types-credits`).flush([product]);
    http.expectOne(`${base}/clients?page=0&size=100`).flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 100 });
    http.expectOne(`${base}/simulations?page=0&size=20`).flush(emptyPage);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.simulation-actions button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.draft = { productCode: 'DEMO_AUTO', clientId: null, principalAmount: 9000,
      durationMonths: 6, monthlyIncome: 10000, monthlyCharges: 1000 };
    fixture.detectChanges();
    const form = root.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(root.textContent).toContain('Le montant minimum pour ce produit est 10000.00 MAD.');
    expect(root.textContent).toContain('La durée minimum pour ce produit est 12 mois.');
    http.expectNone({ method: 'POST', url: `${base}/simulations` });
  });

  it('renders empty and error states and always ends loading after HTTP failure', () => {
    fixture.detectChanges();
    http.expectOne(`${base}/types-credits`).flush([]);
    http.expectOne(`${base}/clients?page=0&size=100`).flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 100 });
    http.expectOne(`${base}/simulations?page=0&size=20`).flush({ message: 'Service unavailable' }, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.simulation-actions button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Aucun produit actif');
    expect(root.textContent).toContain('Service unavailable');
    expect(root.textContent).not.toContain('Chargement de l’historique');
  });

  it('does not load clients when effective UC-008 is absent and still supports standalone simulation', () => {
    auth.hasPermission.and.callFake(permission => permission === 'UC-010');
    fixture.detectChanges();
    http.expectOne(`${base}/types-credits`).flush([product]);
    http.expectNone(`${base}/clients?page=0&size=100`);
    http.expectOne(`${base}/simulations?page=0&size=20`).flush(emptyPage);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.simulation-actions button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[name="clientId"]')).toBeNull();
    expect(root.textContent).not.toContain('Client associé');
  });

  it('gives the analyst read-only simulation history without loading creation data or rendering a form', () => {
    Object.defineProperty(auth, 'user', { configurable: true, get: () => ({ role: 'analyste' }) });
    fixture.detectChanges();
    http.expectNone(`${base}/types-credits`);
    http.expectNone(`${base}/clients?page=0&size=100`);
    http.expectOne(`${base}/simulations?page=0&size=20`).flush({ ...emptyPage, content: [simulation], totalElements: 1 });
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('form')).toBeNull();
    expect(root.textContent).toContain('Consultation seule');
    expect(root.textContent).toContain(simulation.productLabel);
    expect(root.textContent).toContain(fixture.componentInstance.formatAmount('100000.00') + ' MAD');
  });

});

const product = { code: 'DEMO_AUTO', label: 'Automobile — démonstration PFE', familyCode: 'AUTO', annualRate: '5.500000',
  minAmount: '10000.00', maxAmount: '800000.00', minDurationMonths: 12, maxDurationMonths: 84, active: true, version: 1 };
const simulation = { id: 58, clientId: 41, productCode: 'DEMO_AUTO', productLabel: product.label, principalAmount: '100000.00',
  durationMonths: 36, annualRate: '5.500000', monthlyIncome: '10000.00', monthlyCharges: '500.00', monthlyPayment: '3015.55',
  totalCost: '108559.80', interestCost: '8559.80', debtRatio: '35.155500', eligible: true, ineligibilityReason: null,
  createdAt: '2026-12-05T12:00:00Z' };
const emptyPage = { content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 };

