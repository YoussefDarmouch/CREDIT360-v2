import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZoneChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { API_BASE_URL } from '../../app.config';
import { AuthService } from '../../core/auth/auth.service';
import { ClientSignatureComponent } from './client-signature.component';

describe('ClientSignatureComponent', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ClientSignatureComponent>;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClientSignatureComponent],
      providers: [provideZoneChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: API_BASE_URL, useValue: 'http://localhost:8080/api/v1' },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ challengeId: '7a0c07b3-89b0-4b79-b9d0-3dd7dcb2c001' }) } } },
        { provide: AuthService, useValue: { prepareCsrf: () => of({ token: 'csrf' }) } }],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ClientSignatureComponent);
  });
  afterEach(() => http.verify());

  it('renders 6 OTP boxes, submits the challenge code, and shows success state', () => {
    fixture.detectChanges();
    const inputs = Array.from(fixture.nativeElement.querySelectorAll('c360-otp-input input')) as HTMLInputElement[];
    expect(inputs.length).toBe(6);
    '123456'.split('').forEach((digit, idx) => {
      inputs[idx].value = digit;
      inputs[idx].dispatchEvent(new Event('input'));
    });
    fixture.detectChanges();

    const request = http.expectOne('http://localhost:8080/api/v1/signatures/client/confirm');
    expect(request.request.body).toEqual({ challengeId: '7a0c07b3-89b0-4b79-b9d0-3dd7dcb2c001', code: '123456' });
    request.flush({ confirmed: true, allSigned: true, errorCode: null });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Signature confirmée avec succès');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Les trois signatures sont réunies');
  });

  it('displays an expired code error message when API returns OTP_EXPIRED', () => {
    fixture.detectChanges();
    const inputs = Array.from(fixture.nativeElement.querySelectorAll('c360-otp-input input')) as HTMLInputElement[];
    '654321'.split('').forEach((digit, idx) => {
      inputs[idx].value = digit;
      inputs[idx].dispatchEvent(new Event('input'));
    });
    fixture.detectChanges();

    const request = http.expectOne('http://localhost:8080/api/v1/signatures/client/confirm');
    request.flush({ confirmed: false, allSigned: false, errorCode: 'OTP_EXPIRED' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Code expiré');
  });

  it('shows "Retour au dossier" and navigates to returnUrl when fromWorkspace=1', () => {
    const route = TestBed.inject(ActivatedRoute);
    (route.snapshot as { queryParamMap: ReturnType<typeof convertToParamMap> }).queryParamMap = convertToParamMap({
      challengeId: '7a0c07b3-89b0-4b79-b9d0-3dd7dcb2c001',
      ref: 'D-2026-000003',
      fromWorkspace: '1',
      returnUrl: '/dossiers?openDossier=D-2026-000003&tab=dossier-contract',
    });
    const router = TestBed.inject(Router);
    const navSpy = spyOn(router, 'navigateByUrl').and.resolveTo(true);

    fixture.detectChanges();
    const inputs = Array.from(fixture.nativeElement.querySelectorAll('c360-otp-input input')) as HTMLInputElement[];
    '123456'.split('').forEach((digit, idx) => {
      inputs[idx].value = digit;
      inputs[idx].dispatchEvent(new Event('input'));
    });
    fixture.detectChanges();

    http.expectOne('http://localhost:8080/api/v1/signatures/client/confirm')
      .flush({ confirmed: true, allSigned: false, errorCode: null });
    fixture.detectChanges();

    const backBtn = fixture.nativeElement.querySelector('button.secondary-link') as HTMLButtonElement | null;
    expect(backBtn).not.toBeNull();
    expect(backBtn?.textContent).toContain('Retour au dossier');
    backBtn?.click();
    expect(navSpy).toHaveBeenCalledWith('/dossiers?openDossier=D-2026-000003&tab=dossier-contract');
  });
});
