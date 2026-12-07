import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { API_BASE_URL } from '../../app.config';
import { AuthService } from '../auth/auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const apiBaseUrl = inject(API_BASE_URL);
  if (!request.url.startsWith(apiBaseUrl)) return next(request);

  const auth = inject(AuthService);
  const router = inject(Router);
  const authFlow = /\/auth\/(login|refresh|csrf|forgot-password|reset-password)$/.test(request.url);
  const token = auth.accessToken;
  let headers = request.headers;
  if (token && !authFlow) headers = headers.set('Authorization', `Bearer ${token}`);
  const csrfToken = auth.csrfHeaderToken;
  if (csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    headers = headers.set('X-XSRF-TOKEN', csrfToken);
  }
  const securedRequest = request.clone({ headers, withCredentials: true });

  return next(securedRequest).pipe(catchError((error: unknown) => {
    if (!(error instanceof HttpErrorResponse) || error.status !== 401 || authFlow) {
      return throwError(() => error);
    }
    return auth.refresh().pipe(
      switchMap(() => {
        const retry = securedRequest.clone({
          setHeaders: auth.accessToken ? { Authorization: `Bearer ${auth.accessToken}` } : {},
          withCredentials: true,
        });
        return next(retry);
      }),
      catchError((refreshError: unknown) => {
        auth.clearSession();
        void router.navigate(['/login']);
        return throwError(() => refreshError);
      }),
    );
  }));
};
