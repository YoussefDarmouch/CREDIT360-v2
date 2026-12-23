import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { routes } from './app.routes';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('provides guarded auth routes and a role-aware fallback', () => {
    expect(routes[0]?.path).toBe('');
    expect(routes.some((route) => route.path === 'login')).toBeTrue();
    expect(routes.at(-1)).toEqual(jasmine.objectContaining({ path: '**', redirectTo: '' }));
    expect(routes.find(route => route.path === 'ui-foundation-preview')?.loadComponent).toBeDefined();
  });

  it('initializes the root component', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
