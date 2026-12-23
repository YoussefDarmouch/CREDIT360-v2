import { Routes } from '@angular/router';
import { environment } from '../environments/environment';
import { routes as baseRoutes } from './app.routes.base';

export const routes: Routes = environment.production ? baseRoutes : [
  ...baseRoutes,
  { path: 'ui-foundation-preview', loadComponent: () => import('./shared/ui/ui-foundation-demo.component').then(module => module.UiFoundationDemoComponent) },
  { path: '**', redirectTo: '' },
];
