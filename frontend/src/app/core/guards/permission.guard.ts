import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../auth/auth.service';

export const permissionGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureSession().pipe(map((valid) => {
    if (!valid) return router.parseUrl('/login');
    const requiredRole = route.data['role'] as string | undefined;
    const requiredRoles = route.data['roles'] as string[] | undefined;
    const requiredPermission = route.data['permission'] as string | undefined;
    const user = auth.user;
    if (user?.mustChangePassword && route.routeConfig?.path !== 'change-password') {
      return router.parseUrl('/change-password');
    }
    const allowed = !!user
      && (!requiredRole || user.role === requiredRole)
      && (!requiredRoles || requiredRoles.includes(user.role))
      && (!requiredPermission || auth.hasPermission(requiredPermission));
    return allowed ? true : router.parseUrl('/forbidden');
  }));
};
