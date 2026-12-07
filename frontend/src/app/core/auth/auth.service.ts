import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { BehaviorSubject, catchError, finalize, map, Observable, of, shareReplay, switchMap, tap } from 'rxjs';
import { API_BASE_URL } from '../../app.config';
import { AuthResponse, AuthSession, AuthUser } from '../models/auth-session.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly sessionSubject = new BehaviorSubject<AuthSession | null>(null);
  private refreshRequest: Observable<AuthSession> | null = null;
  private csrfToken: string | null = null;

  readonly session$ = this.sessionSubject.asObservable();
  get session(): AuthSession | null { return this.sessionSubject.value; }
  get user(): AuthUser | null { return this.sessionSubject.value?.user ?? null; }
  get accessToken(): string | null { return this.sessionSubject.value?.accessToken ?? null; }

  login(email: string, password: string): Observable<AuthSession> {
    return this.fetchCsrf().pipe(
      switchMap(() => this.http.post<AuthResponse>(`${this.apiBaseUrl}/auth/login`, { email, password }, { withCredentials: true })),
      map((response) => this.toSession(response)),
      tap((session) => this.sessionSubject.next(session)),
    );
  }

  refresh(): Observable<AuthSession> {
    if (this.refreshRequest) return this.refreshRequest;
    this.refreshRequest = this.fetchCsrf().pipe(
      switchMap(() => this.http.post<AuthResponse>(`${this.apiBaseUrl}/auth/refresh`, {}, { withCredentials: true })),
      map((response) => this.toSession(response)),
      tap((session) => this.sessionSubject.next(session)),
      shareReplay({ bufferSize: 1, refCount: false }),
      finalize(() => { this.refreshRequest = null; }),
    );
    return this.refreshRequest;
  }

  ensureSession(): Observable<boolean> {
    const current = this.session;
    if (current && current.expiresAt > Date.now() + 15_000) return of(true);
    return this.refresh().pipe(map(() => true), catchError(() => { this.clearSession(); return of(false); }));
  }

  logout(): Observable<void> {
    return this.fetchCsrf().pipe(
      switchMap(() => this.http.post<void>(`${this.apiBaseUrl}/auth/logout`, {}, { withCredentials: true })),
      catchError((error: unknown) => { throw error; }),
      finalize(() => this.clearSession()),
    );
  }

  forgotPassword(email: string): Observable<void> {
    return this.fetchCsrf().pipe(
      switchMap(() => this.http.post<void>(`${this.apiBaseUrl}/auth/forgot-password`, { email }, { withCredentials: true })),
    );
  }

  resetPassword(token: string, newPassword: string): Observable<void> {
    return this.fetchCsrf().pipe(
      switchMap(() => this.http.post<void>(`${this.apiBaseUrl}/auth/reset-password`, { token, newPassword }, { withCredentials: true })),
    );
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.fetchCsrf().pipe(
      switchMap(() => this.http.post<void>(`${this.apiBaseUrl}/auth/change-password`,
        { currentPassword, newPassword }, { withCredentials: true })),
      tap(() => this.clearSession()),
    );
  }

  hasPermission(permission: string): boolean {
    return this.user?.permissions.includes(permission) ?? false;
  }

  landingPath(user: AuthUser | null = this.user): string {
    if (!user) return '/login';
    if (user.mustChangePassword) return '/change-password';
    if (user.role === 'administrateur') return '/admin/dashboard';
    return `/home/${user.role}`;
  }

  clearSession(): void {
    this.sessionSubject.next(null);
  }

  get csrfHeaderToken(): string | null { return this.csrfToken; }

  prepareCsrf(): Observable<unknown> { return this.fetchCsrf(); }

  private fetchCsrf(): Observable<unknown> {
    return this.http.get<{ token: string }>(`${this.apiBaseUrl}/auth/csrf`, { withCredentials: true })
      .pipe(tap((response) => { this.csrfToken = response.token; }));
  }

  private toSession(response: AuthResponse): AuthSession {
    return { ...response, expiresAt: Date.now() + response.expiresIn * 1000 };
  }
}
