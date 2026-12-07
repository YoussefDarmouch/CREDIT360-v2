import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZoneChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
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
      providers: [provideZoneChangeDetection(), provideHttpClient(), provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:8080/api/v1' },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ challengeId: '7a0c07b3-89b0-4b79-b9d0-3dd7dcb2c001' }) } } },
        { provide: AuthService, useValue: { prepareCsrf: () => of({ token: 'csrf' }) } }],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ClientSignatureComponent);
  });
  afterEach(() => http.verify());

  it('posts the challenge code and renders the API confirmation', () => {
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = '123456'; input.dispatchEvent(new Event('input')); fixture.detectChanges();
    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    const request = http.expectOne('http://localhost:8080/api/v1/signatures/client/confirm');
    expect(request.request.body).toEqual({ challengeId: '7a0c07b3-89b0-4b79-b9d0-3dd7dcb2c001', code: '123456' });
    request.flush({ confirmed: true, allSigned: true, errorCode: null });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Les trois signatures sont réunies');
  });
});
