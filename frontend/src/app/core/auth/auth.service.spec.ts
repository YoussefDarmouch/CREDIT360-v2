import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../app.config';
import { AuthService } from './auth.service';
import { AuthResponse } from '../models/auth-session.model';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  const api = 'http://localhost:8080/api/v1';
  const response: AuthResponse = {
    accessToken: 'short-lived-access-token',
    tokenType: 'Bearer',
    expiresIn: 600,
    user: { id: 7, email: 'person@example.test', fullName: 'Compte de test', role: 'analyste', permissions: ['UC-005'] },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: api }],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('fetches CSRF before login and keeps the access token only in memory', () => {
    let landing = '';
    service.login('person@example.test', 'local test password').subscribe((session) => {
      landing = service.landingPath(session.user);
    });
    const csrf = http.expectOne(`${api}/auth/csrf`);
    expect(csrf.request.withCredentials).toBeTrue();
    csrf.flush({ token: 'csrf-test-value' });
    const login = http.expectOne(`${api}/auth/login`);
    expect(login.request.method).toBe('POST');
    expect(login.request.withCredentials).toBeTrue();
    login.flush(response);

    expect(service.accessToken).toBe(response.accessToken);
    expect(landing).toBe('/home/analyste');
    expect(localStorage.getItem('accessToken')).toBeNull();
  });

  it('restores a session after reload through the HttpOnly refresh cookie', () => {
    let restored = false;
    service.ensureSession().subscribe((authenticated) => { restored = authenticated; });
    http.expectOne(`${api}/auth/csrf`).flush({ token: 'csrf-refresh' });
    const refresh = http.expectOne(`${api}/auth/refresh`);
    expect(refresh.request.withCredentials).toBeTrue();
    expect(JSON.stringify(refresh.request.body)).not.toContain('refreshToken');
    refresh.flush(response);

    expect(restored).toBeTrue();
    expect(service.user?.role).toBe('analyste');
  });

  it('routes an administratively provisioned account to mandatory password change', () => {
    expect(service.landingPath({ ...response.user, mustChangePassword: true })).toBe('/change-password');
  });

  it('routes administrators to the real administration dashboard', () => {
    expect(service.landingPath({ ...response.user, role: 'administrateur' })).toBe('/admin/dashboard');
  });
});
