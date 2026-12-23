import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { API_BASE_URL } from '../app.config';
import { AuthService } from '../core/auth/auth.service';
import { ThemeService } from '../core/services/theme.service';
import { ClientLayoutComponent } from './client-layout.component';

describe('ClientLayoutComponent & ThemeService', () => {
  beforeEach(async () => {
    localStorage.removeItem('credit360-theme');
    await TestBed.configureTestingModule({
      imports: [ClientLayoutComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: API_BASE_URL, useValue: 'http://localhost:8080' },
      ],
    }).compileComponents();

    const auth = TestBed.inject(AuthService);
    spyOnProperty(auth, 'user', 'get').and.returnValue({
      id: 1,
      email: 'conseiller@credit360.local',
      fullName: 'Sara Benali',
      role: 'conseiller',
      permissions: ['UC-060', 'UC-008', 'UC-010', 'UC-012', 'UC-038', 'UC-058'],
      mustChangePassword: false,
    });
    spyOn(auth, 'hasPermission').and.callFake((perm: string) =>
      ['UC-060', 'UC-008', 'UC-010', 'UC-012', 'UC-038', 'UC-058'].includes(perm),
    );
  });

  it('toggles light and dark theme and persists to localStorage', () => {
    const theme = TestBed.inject(ThemeService);
    theme.setTheme('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    theme.toggle();
    expect(theme.theme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('credit360-theme')).toBe('dark');
  });

  it('renders collapsible sidebar, sticky navbar with breadcrumbs, and mobile bottom bar', () => {
    const fixture = TestBed.createComponent(ClientLayoutComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('.workspace-sidebar')).toBeTruthy();
    expect(el.querySelector('.workspace-header')).toBeTruthy();
    expect(el.querySelector('.breadcrumbs')).toBeTruthy();
    expect(el.querySelector('.global-search')).toBeNull();
    expect(el.querySelector('.mobile-bottom-bar')).toBeTruthy();
    expect(el.querySelectorAll('.mobile-bottom-bar a').length).toBeLessThanOrEqual(4);

    // Toggle sidebar collapse
    const collapseBtn = el.querySelector<HTMLButtonElement>('.sidebar-collapse-toggle')!;
    collapseBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('.workspace-shell')?.classList.contains('compact')).toBeTrue();
  });

  it('closes profile menu on Escape', () => {
    const fixture = TestBed.createComponent(ClientLayoutComponent);
    const component = fixture.componentInstance;

    component.profileMenuOpen = true;
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(component.profileMenuOpen).toBeFalse();
  });
});
