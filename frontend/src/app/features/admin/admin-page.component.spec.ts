import { ActivatedRoute } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AdminApiService } from '../../core/services/admin-api.service';
import { AdminPageComponent } from './admin-page.component';
import { AuthService } from '../../core/auth/auth.service';

describe('AdminPageComponent', () => {
  it('renders individual denials and restores inherited permissions', async () => {
    const api = jasmine.createSpyObj<AdminApiService>('AdminApiService', ['users', 'userPermissions', 'updateUserPermissions']);
    const user = { id: 9, email: 'personne@example.test', professionalEmail: 'personne@example.test',
      fullName: 'Samira Test', firstName: 'Samira', lastName: 'Test', professionalRegistration: 'MAT-9',
      professionalPhone: null, professionalFunction: 'Conseillère', profilePhotoReference: null,
      roleCode: 'CONSEILLER', active: true, mustChangePassword: false, version: 'v1',
      createdAt: '2026-01-01T00:00:00Z', lastLoginAt: null };
    const view = { userId: 9, displayName: 'Samira Test', roleCode: 'CONSEILLER', version: 'p1',
      inheritedPermissionCodes: ['UC-005'], deniedPermissionCodes: ['UC-005'], effectivePermissionCodes: [],
      domains: [{ domainCode: 'Profil', permissions: [{ permissionCode: 'UC-005', description: 'Profil',
        inherited: true, denied: true, effective: false, customizable: true }] }] };
    api.users.and.returnValue(of({ content: [user], totalElements: 1, totalPages: 1, number: 0, size: 20 }));
    api.userPermissions.and.returnValue(of(view));
    api.updateUserPermissions.and.returnValue(of({ ...view, version: 'p2', deniedPermissionCodes: [],
      effectivePermissionCodes: ['UC-005'] }));
    await TestBed.configureTestingModule({ imports: [AdminPageComponent], providers: [
      { provide: AdminApiService, useValue: api },
      { provide: AuthService, useValue: jasmine.createSpyObj('AuthService', ['refresh']) },
      { provide: ActivatedRoute, useValue: { data: of({ section: 'users' }) } },
    ] }).compileComponents();
    const fixture = TestBed.createComponent(AdminPageComponent);
    fixture.detectChanges();
    fixture.componentInstance.openUserPermissions(user);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('1 restreintes');
    expect((fixture.nativeElement.querySelector('section[aria-label="Permissions individuelles"] input[type="checkbox"]') as HTMLInputElement).checked).toBeFalse();
    fixture.componentInstance.managedDenied.clear();
    fixture.componentInstance.confirmPermissionSave = true;
    fixture.componentInstance.saveManagedPermissions();
    fixture.detectChanges();
    expect(api.updateUserPermissions).toHaveBeenCalledWith(9, [], 'p1');
    expect(fixture.nativeElement.textContent).toContain('1 effectives');
  });
  it('renders professional identity returned by the API', async () => {
    const api = jasmine.createSpyObj<AdminApiService>('AdminApiService', ['users', 'rolePermissions']);
    api.users.and.returnValue(of({ content: [{ id: 9, email: 'personne@example.test', professionalEmail: 'personne@example.test',
      fullName: 'Samira Test', firstName: 'Samira', lastName: 'Test', professionalRegistration: 'MAT-9',
      professionalPhone: null, professionalFunction: 'Conseillère', profilePhotoReference: null,
      roleCode: 'CONSEILLER', active: true, mustChangePassword: false, version: 'v1',
      createdAt: '2026-01-01T00:00:00Z', lastLoginAt: null }], totalElements: 1, totalPages: 1, number: 0, size: 20 }));
    await TestBed.configureTestingModule({ imports: [AdminPageComponent], providers: [
      { provide: AdminApiService, useValue: api },
      { provide: AuthService, useValue: jasmine.createSpyObj('AuthService', ['refresh']) },
      { provide: ActivatedRoute, useValue: { data: of({ section: 'users' }) } },
    ] }).compileComponents();
    const fixture = TestBed.createComponent(AdminPageComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Samira Test');
    expect(text).toContain('MAT-9');
    expect(text).toContain('Conseillère');
    expect(text).toContain('Jamais');
    fixture.componentInstance.editUser(fixture.componentInstance.users[0]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[formControlName="temporaryPassword"]')).toBeNull();
    expect((fixture.nativeElement.querySelector('input[formControlName="firstName"]') as HTMLInputElement).value).toBe('Samira');
    expect((fixture.nativeElement.querySelector('input[formControlName="professionalRegistration"]') as HTMLInputElement).value).toBe('MAT-9');
    expect(fixture.nativeElement.querySelector('select[formControlName="active"]')).not.toBeNull();
  });
  it('renders the real user administration form with a temporary password requirement', async () => {
    const api = jasmine.createSpyObj<AdminApiService>('AdminApiService', ['users', 'rolePermissions']);
    api.users.and.returnValue(of({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 }));
    api.rolePermissions.and.returnValue(of([{ roleCode: 'CONSEILLER', displayName: 'Conseiller', domains: [
      { domainCode: 'Profil', permissions: [{ permissionCode: 'UC-005', description: 'Profil', assigned: true, customizable: true }] },
    ] }]));

    await TestBed.configureTestingModule({
      imports: [AdminPageComponent],
      providers: [
        { provide: AdminApiService, useValue: api },
        { provide: AuthService, useValue: jasmine.createSpyObj('AuthService', ['refresh']) },
        { provide: ActivatedRoute, useValue: { data: of({ section: 'users' }) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminPageComponent);
    fixture.detectChanges();
    fixture.componentInstance.openCreate();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Gestion des utilisateurs');
    expect(fixture.nativeElement.querySelector('input[formControlName="firstName"]')).not.toBeNull();
    fixture.componentInstance.userForm.patchValue({ firstName: 'Test', lastName: 'User', professionalRegistration: 'MAT-1',
      professionalEmail: 'test@example.test', professionalFunction: 'Conseiller', temporaryPassword: 'temporary-password' });
    fixture.componentInstance.nextUserStep();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[formControlName="temporaryPassword"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('select[formControlName="active"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('12 caractères minimum');
    fixture.componentInstance.nextUserStep();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('1 héritées');
    expect(fixture.nativeElement.textContent).toContain('Restaurer les permissions du rôle');
    expect(fixture.nativeElement.textContent).toContain('Aucun compte ne correspond');
  });
});
