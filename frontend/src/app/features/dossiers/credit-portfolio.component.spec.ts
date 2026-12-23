import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZoneChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../app.config';
import { AuthService } from '../../core/auth/auth.service';
import { CreditPortfolioComponent } from './credit-portfolio.component';

describe('CreditPortfolioComponent', () => {
  const base = 'http://localhost:8080/api/v1';
  let http: HttpTestingController;
  let fixture: ComponentFixture<CreditPortfolioComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreditPortfolioComponent],
      providers: [provideZoneChangeDetection(), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: base }, { provide: AuthService, useValue: { hasPermission: () => true } }],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CreditPortfolioComponent);
  });

  afterEach(() => http.verify());

  it('renders real credit response and its schedule in the DOM', () => {
    fixture.detectChanges();
    http.expectOne(`${base}/credits`).flush([{ id: 4, reference: 'CRD-TEST', applicationReference: 'D-TEST', principalAmount: '150000.00',
      annualRate: '5.500000', durationMonths: 60, monthlyPayment: '2865.17', outstandingPrincipal: '150000.00', currency: 'MAD', disbursedOn: '2026-01-01', status: 'ACTIF' }]);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('CRD-TEST');
    expect(element.textContent).toContain('Voir les détails');
    expect(element.textContent).toContain('150,000.00 MAD');
    const desktopTable = element.querySelector('.desktop-only') as HTMLElement;
    const mobileCards = element.querySelector('.mobile-credit-cards') as HTMLElement;
    const desktopHidden = getComputedStyle(desktopTable).display === 'none';
    const mobileHidden = getComputedStyle(mobileCards).display === 'none';
    expect(desktopHidden).not.toBe(mobileHidden);

    fixture.componentInstance.loadSchedule(fixture.componentInstance.credits[0]);
    http.expectOne(`${base}/credits/CRD-TEST/echeances`).flush([{ number: 1, dueDate: '2026-02-01', principalDue: '2177.67', interestDue: '687.50', status: 'A_PAYER' }]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('c360-modal-form.credit-details-dialog dialog[open]')).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('5.5 %');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('À payer');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('687.50 MAD');
  });

  it('posts a simulated payment with explicit installment allocations and refreshes the schedule', () => {
    fixture.detectChanges();
    const credit = { id: 5, reference: 'CRD-PAY', applicationReference: 'APP-PAY', principalAmount: '1000.00',
      annualRate: '0.000000', durationMonths: 1, monthlyPayment: '1010.00', outstandingPrincipal: '1000.00',
      currency: 'MAD', disbursedOn: '2026-01-01', status: 'ACTIF' };
    http.expectOne(`${base}/credits`).flush([credit]);
    fixture.componentInstance.loadSchedule(credit);
    http.expectOne(`${base}/credits/CRD-PAY/echeances`).flush([{ number: 1, dueDate: '2026-02-01', principalDue: '1000.00', interestDue: '10.00', status: 'A_PAYER' }]);
    fixture.componentInstance.allocations[1] = { principalAmount: 1000, interestAmount: 10 };
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Référence paiement');
    fixture.componentInstance.recordPayment(credit);

    const payment = http.expectOne(`${base}/credits/CRD-PAY/remboursements`);
    expect(payment.request.method).toBe('POST');
    expect(payment.request.body.paymentReference).toMatch(/^PAY-[A-F0-9]{24}$/);
    expect(payment.request.body).toEqual({ paymentReference: fixture.componentInstance.paymentReference, amount: '1010.00',
      allocations: [{ installmentNumber: 1, principalAmount: 1000, interestAmount: 10 }] });
    payment.flush({ id: 12, creditReference: 'CRD-PAY', paymentReference: payment.request.body.paymentReference, amount: '1010.00', paidAt: '2026-02-01T00:00:00Z', allocations: [] });
    http.expectOne(`${base}/credits`).flush([{ ...credit, outstandingPrincipal: '0.00' }]);
    http.expectOne(`${base}/credits/CRD-PAY/echeances`).flush([{ number: 1, dueDate: '2026-02-01', principalDue: '1000.00', interestDue: '10.00', status: 'PAYEE' }]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Paiement simulé enregistré.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Payée');
  });

  it('reuses the generated payment reference when retrying the same payload', () => {
    fixture.detectChanges();
    const credit = { id: 6, reference: 'CRD-RETRY', applicationReference: 'APP-RETRY', principalAmount: '1000.00',
      annualRate: '0.000000', durationMonths: 1, monthlyPayment: '1000.00', outstandingPrincipal: '1000.00',
      currency: 'MAD', disbursedOn: '2026-01-01', status: 'ACTIF' };
    http.expectOne(`${base}/credits`).flush([credit]);
    fixture.componentInstance.loadSchedule(credit);
    http.expectOne(`${base}/credits/CRD-RETRY/echeances`).flush([{ number: 1, dueDate: '2026-02-01', principalDue: '1000.00', interestDue: '0.00', status: 'A_PAYER' }]);
    fixture.componentInstance.allocations[1] = { principalAmount: 100, interestAmount: 0 };
    fixture.componentInstance.recordPayment(credit);
    const firstAttempt = http.expectOne(`${base}/credits/CRD-RETRY/remboursements`);
    const reference = firstAttempt.request.body.paymentReference;
    firstAttempt.flush({ message: 'Réponse temporairement indisponible' }, { status: 503, statusText: 'Unavailable' });

    fixture.componentInstance.recordPayment(credit);
    const retry = http.expectOne(`${base}/credits/CRD-RETRY/remboursements`);
    expect(retry.request.body.paymentReference).toBe(reference);
    retry.flush({ id: 13, creditReference: 'CRD-RETRY', paymentReference: reference, amount: '100.00', paidAt: '2026-02-01T00:00:00Z', allocations: [] });
    http.expectOne(`${base}/credits`).flush([credit]);
    http.expectOne(`${base}/credits/CRD-RETRY/echeances`).flush([{ number: 1, dueDate: '2026-02-01', principalDue: '1000.00', interestDue: '0.00', status: 'PARTIELLEMENT_PAYEE' }]);
  });
});
