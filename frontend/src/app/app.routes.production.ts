import { Routes } from '@angular/router';
import { routes as baseRoutes } from './app.routes.base';

export const routes: Routes = [...baseRoutes, { path: '**', redirectTo: '' }];
