import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject, tap, throwError } from 'rxjs';
import { API_BASE_URL } from '../../app.config';
import { AuthService } from '../auth/auth.service';
import { AuthSession } from '../models/auth-session.model';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  it('sends the active bearer token to protected admin API requests', () => {
    const auth = {
      accessToken: 'test-access-token',
      csrfHeaderToken: null,
      refresh: jasmine.createSpy('refresh'),
      clearSession: jasmine.createSpy('clearSession'),
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:8080/api/v1' },
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate') } },
      ],
    });

    TestBed.inject(HttpClient).get('http://localhost:8080/api/v1/admin/dashboard').subscribe();

    const request = TestBed.inject(HttpTestingController).expectOne('http://localhost:8080/api/v1/admin/dashboard');
    expect(request.request.headers.get('Authorization')).toBe('Bearer test-access-token');
    request.flush({ totalUsers: 0 });
  });

  it('refreshes after a 401 and retries once with the replacement access token', () => {
    let accessToken = 'expired-access-token';
    const refreshed = new Subject<AuthSession>();
    const auth = {
      get accessToken() { return accessToken; },
      csrfHeaderToken: null,
      refresh: jasmine.createSpy('refresh').and.returnValue(refreshed.asObservable().pipe(
        tap((session: AuthSession) => { accessToken = session.accessToken; }),
      )),
      clearSession: jasmine.createSpy('clearSession'),
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:8080/api/v1' },
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate') } },
      ],
    });

    TestBed.inject(HttpClient).get('http://localhost:8080/api/v1/admin/dashboard').subscribe();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8080/api/v1/admin/dashboard').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.refresh).toHaveBeenCalledTimes(1);

    refreshed.next({ accessToken: 'replacement-access-token', tokenType: 'Bearer', expiresIn: 600,
      expiresAt: Date.now() + 600_000,
      user: { id: 1, email: 'admin@example.invalid', fullName: 'Test Admin', role: 'administrateur', permissions: [] } });
    const retry = http.expectOne('http://localhost:8080/api/v1/admin/dashboard');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer replacement-access-token');
    retry.flush({ totalUsers: 0 });
    refreshed.complete();
    expect(auth.clearSession).not.toHaveBeenCalled();
  });

  it('clears the local session and redirects to login when refresh also returns 401', () => {
    const navigate = jasmine.createSpy('navigate');
    const auth = {
      accessToken: 'expired-access-token',
      csrfHeaderToken: null,
      refresh: jasmine.createSpy('refresh').and.returnValue(throwError(() =>
        new HttpErrorResponse({ status: 401, statusText: 'Unauthorized' }))),
      clearSession: jasmine.createSpy('clearSession'),
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:8080/api/v1' },
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: { navigate } },
      ],
    });

    TestBed.inject(HttpClient).get('http://localhost:8080/api/v1/admin/dashboard').subscribe({ error: () => undefined });
    TestBed.inject(HttpTestingController).expectOne('http://localhost:8080/api/v1/admin/dashboard')
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.refresh).toHaveBeenCalledTimes(1);
    expect(auth.clearSession).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
