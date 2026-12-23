import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LOCALE_ID, provideZoneChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { By } from '@angular/platform-browser';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ClientPage, ClientRecord } from '../../core/services/client-api.service';
import { API_BASE_URL } from '../../app.config';
import { routes } from '../../app.routes';
import { ClientPageComponent } from './client-page.component';

describe('client management pages', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let currentUser: AuthService['user'];
  let auth: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    currentUser = {
      id: 22, email: 'conseiller@example.test', fullName: 'Conseiller Test', role: 'conseiller',
      permissions: ['UC-007', 'UC-008', 'UC-009'],
    };
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['ensureSession', 'landingPath', 'hasPermission', 'logout', 'clearSession']);
    auth.ensureSession.and.returnValue(of(true));
    auth.hasPermission.and.callFake(permission => currentUser?.permissions.includes(permission) ?? false);
    auth.logout.and.returnValue(of(void 0));
    Object.defineProperty(auth, 'user', { get: () => currentUser });

    await TestBed.configureTestingModule({
      providers: [
        provideZoneChangeDetection({ eventCoalescing: true }), provideHttpClient(), provideHttpClientTesting(),
        provideRouter(routes),
        { provide: API_BASE_URL, useValue: 'http://localhost:8080/api/v1' },
        { provide: LOCALE_ID, useValue: 'fr-FR' },
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
  });

  beforeEach(async () => {
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  it('renders real paginated API data and navigates to an authorized client detail', async () => {
    await harness.navigateByUrl('/clients');
    http.expectOne(request => request.url === 'http://localhost:8080/api/v1/clients'
      && request.params.get('page') === '0' && request.params.get('size') === '20').flush(page([client()]));
    harness.detectChanges();
    expect(clientRoot().textContent).toContain('CIN-123');
    expect(clientRoot().textContent).toContain('Samira El Amrani');

    (clientRoot().querySelector('.icon-action[aria-label^="Consulter"]') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    harness.detectChanges();

    const detail = http.expectOne('http://localhost:8080/api/v1/clients/41');
    detail.flush(client());
    harness.detectChanges();
    const dialog = clientRoot().querySelector('dialog[open]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('Samira El Amrani');
    expect(dialog?.textContent).toContain('Casablanca');
    expect(dialog?.textContent).toContain('1 janvier 1988');
  });

  it('shows loading, empty, and API error states', async () => {
    await harness.navigateByUrl('/clients');
    expect(clientRoot().textContent).toContain('Chargement des clients');
    http.expectOne('http://localhost:8080/api/v1/clients?page=0&size=20').flush(page([]));
    harness.detectChanges();
    expect(clientRoot().textContent).toContain('Aucun client à afficher');

    (clientRoot().querySelector('c360-filter-bar button.quiet') as HTMLButtonElement).click();
    http.expectOne('http://localhost:8080/api/v1/clients?page=0&size=20').flush({ message: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    harness.detectChanges();
    expect(clientRoot().textContent).toContain('Vous n’avez pas l’autorisation');
  });

  it('creates a client and reloads the list with the created identity', async () => {
    await harness.navigateByUrl('/clients');
    http.expectOne('http://localhost:8080/api/v1/clients?page=0&size=20').flush(page([]));
    harness.detectChanges();
    (clientRoot().querySelector('.heading .primary') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    const dialog = clientRoot().querySelector('dialog');
    expect(dialog?.getAttribute('data-size')).toBe('lg');
    expect(dialog?.querySelectorAll('h2').length).toBe(1);
    await fill('nationalId', 'CIN-123');
    await fill('firstName', 'Samira');
    await fill('lastName', 'El Amrani');
    await fill('phone', '0600000000');
    await fill('profession', 'Commerçante');
    await fill('address', 'Casablanca');
    component().createDraft = { nationalId: 'CIN-123', firstName: 'Samira', lastName: 'El Amrani', birthDate: '1988-01-01',
      maritalStatus: 'MARIE', dependentsCount: 1, phone: '0600000000', email: null, address: 'Casablanca', city: 'Casablanca',
      country: 'Maroc', employmentStatus: 'COMMERCANT', profession: 'Artisane' };
    harness.detectChanges();
    clientRoot().querySelector('.edit-form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    harness.detectChanges();
    const creation = http.expectOne({ method: 'POST', url: 'http://localhost:8080/api/v1/clients' });
    expect(creation.request.body).toEqual({ nationalId: 'CIN-123', firstName: 'Samira', lastName: 'El Amrani', birthDate: '1988-01-01',
      maritalStatus: 'MARIE', dependentsCount: 1, phone: '0600000000', email: null, address: 'Casablanca', city: 'Casablanca',
      country: 'Maroc', employmentStatus: 'COMMERCANT', profession: 'Artisane' });
    creation.flush(client(), { status: 201, statusText: 'Created' });
    const reload = http.expectOne(request => request.url === 'http://localhost:8080/api/v1/clients'
      && request.params.get('q') === 'CIN-123');
    reload.flush(page([client()]));
    harness.detectChanges();
    expect(clientRoot().textContent).toContain('Le client a été créé.');
    expect(clientRoot().textContent).toContain('CIN-123');
  });

  it('renders the three profile sections, French controlled options, and legacy missing values', async () => {
    await harness.navigateByUrl('/clients');
    http.expectOne('http://localhost:8080/api/v1/clients?page=0&size=20').flush(page([]));
    (clientRoot().querySelector('.heading .primary') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(clientRoot().textContent).toContain('Informations personnelles');
    expect(clientRoot().textContent).toContain('Coordonnées');
    expect(clientRoot().textContent).toContain('Informations professionnelles');
    expect(component().createDraft.country).toBe('Maroc');
    expect((clientRoot().querySelector('[name="country"]') as HTMLInputElement).value).toBe('Maroc');
    expect(clientRoot().querySelectorAll('[name="maritalStatus"] option').length).toBe(5);
    component().createDraft.employmentStatus = 'RETRAITE';
    harness.detectChanges();
    expect((clientRoot().querySelector('[name="profession"]') as HTMLInputElement).required).toBeFalse();

    await harness.navigateByUrl('/clients/41');
    http.expectOne('http://localhost:8080/api/v1/clients/41').flush({ ...client(), birthDate: null,
      maritalStatus: null, dependentsCount: null, city: null, country: null, employmentStatus: null, profession: null });
    harness.detectChanges();
    expect(clientRoot().textContent).toContain('Non renseignée');
    expect(clientRoot().textContent).toContain('Non renseigné');
    (clientRoot().querySelector('.detail-actions .primary') as HTMLButtonElement).click();
    harness.detectChanges();
    expect(clientRoot().querySelector('[name="editBirthDate"]')).not.toBeNull();
  });

  it('allows editing contact data on a legacy client without inventing its missing V014 fields', async () => {
    await harness.navigateByUrl('/clients/41');
    const legacy = { ...client(), birthDate: null, maritalStatus: null, dependentsCount: null,
      city: null, country: null, employmentStatus: null };
    http.expectOne('http://localhost:8080/api/v1/clients/41').flush(legacy);
    harness.detectChanges();
    (clientRoot().querySelector('.detail-actions .primary') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(component().editDraft.phone).toBe(legacy.phone);
    expect(component().editDraft.address).toBe(legacy.address);
    expect(component().editDraft.birthDate).toBeNull();
    expect(component().editDraft.city).toBe('');
    expect(component().editDraft.country).toBe('');
    expect(component().editDraft.employmentStatus).toBe('');

    const form = clientRoot().querySelector('.edit-form') as HTMLFormElement;
    expect((clientRoot().querySelector('[name="editCity"]') as HTMLInputElement).required).toBeFalse();
    expect((clientRoot().querySelector('[name="editCountry"]') as HTMLInputElement).required).toBeFalse();
    expect((clientRoot().querySelector('[name="editEmploymentStatus"]') as HTMLSelectElement).required).toBeFalse();
    await fill('editPhone', '0612345678');
    await fill('editAddress', 'Nouvelle adresse');
    harness.detectChanges();
    expect(form.checkValidity()).toBeTrue();
    component().editDraft = { phone: '0612345678', email: null, address: 'Nouvelle adresse', profession: null,
      birthDate: null, maritalStatus: null, dependentsCount: null, city: '', country: '', employmentStatus: '' };
    harness.detectChanges();
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    harness.detectChanges();

    const update = http.expectOne({ method: 'PATCH', url: 'http://localhost:8080/api/v1/clients/41' });
    expect(update.request.headers.get('If-Match')).toBe('"AQIDBAUGBwg"');
    expect(update.request.body).toEqual({ phone: '0612345678', email: null, address: 'Nouvelle adresse', profession: null,
      birthDate: null, maritalStatus: null, dependentsCount: null, city: null, country: null, employmentStatus: null });
    const saved = { ...legacy, phone: '0612345678', address: 'Nouvelle adresse', version: 'AgMEBQYHCAk' };
    update.flush(saved);
    harness.detectChanges();
    expect(clientRoot().textContent).toContain('Les coordonnées ont été mises à jour.');
    expect(clientRoot().textContent).toContain('0612345678');
    expect(clientRoot().querySelector('.edit-form')).toBeNull();
    expect(component().client?.version).toBe('AgMEBQYHCAk');
  });

  it('sends completed legacy profile values while omitting immutable identity fields', async () => {
    await harness.navigateByUrl('/clients/41');
    http.expectOne('http://localhost:8080/api/v1/clients/41').flush({ ...client(), birthDate: null,
      maritalStatus: null, dependentsCount: null, city: null, country: null, employmentStatus: null });
    harness.detectChanges();
    (clientRoot().querySelector('.detail-actions .primary') as HTMLButtonElement).click();
    component().editDraft = { phone: '0600000000', email: null, address: 'Casablanca', profession: 'Artisane',
      birthDate: '1988-01-01', maritalStatus: 'MARIE', dependentsCount: 1, city: 'Casablanca', country: 'Maroc', employmentStatus: 'COMMERCANT' };
    harness.detectChanges();
    clientRoot().querySelector('.edit-form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const update = http.expectOne({ method: 'PATCH', url: 'http://localhost:8080/api/v1/clients/41' });
    expect(update.request.body).not.toEqual(jasmine.objectContaining({ nationalId: jasmine.anything(), firstName: jasmine.anything(), lastName: jasmine.anything() }));
    expect(update.request.body.city).toBe('Casablanca');
    expect(update.request.body.birthDate).toBe('1988-01-01');
    update.flush({ ...client(), birthDate: '1988-01-01', version: 'AgMEBQYHCAk' });
    harness.detectChanges();
    expect(component().client?.birthDate).toBe('1988-01-01');
  });

  it('updates a post-V014 client and replaces the displayed version from the PATCH response', async () => {
    await harness.navigateByUrl('/clients/41');
    http.expectOne('http://localhost:8080/api/v1/clients/41').flush(client());
    harness.detectChanges();
    (clientRoot().querySelector('.detail-actions .primary') as HTMLButtonElement).click();
    harness.detectChanges();
    component().editDraft = { phone: '0611111111', email: 'samira@example.test', address: 'Nouvelle adresse',
      profession: 'Commerçante', birthDate: '1988-01-01', maritalStatus: 'MARIE', dependentsCount: 1,
      city: 'Casablanca', country: 'Maroc', employmentStatus: 'COMMERCANT' };
    harness.detectChanges();
    clientRoot().querySelector('.edit-form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const update = http.expectOne({ method: 'PATCH', url: 'http://localhost:8080/api/v1/clients/41' });
    expect(update.request.headers.get('If-Match')).toBe('"AQIDBAUGBwg"');
    expect(update.request.body).not.toEqual(jasmine.objectContaining({ nationalId: jasmine.anything(), firstName: jasmine.anything(), lastName: jasmine.anything() }));
    update.flush({ ...client(), phone: '0611111111', address: 'Nouvelle adresse', version: 'AgMEBQYHCAk' });
    harness.detectChanges();
    expect(component().client?.version).toBe('AgMEBQYHCAk');
    expect(clientRoot().textContent).toContain('0611111111');
  });

  it('hides the edit action without effective UC-009', async () => {
    currentUser = { ...currentUser!, permissions: ['UC-008'] };
    await harness.navigateByUrl('/clients/41');
    http.expectOne('http://localhost:8080/api/v1/clients/41').flush(client());
    harness.detectChanges();
    expect(clientRoot().querySelector('.detail-actions .primary')).toBeNull();
  });

  it('updates only contact fields with the rowversion precondition and displays a 409 conflict', async () => {
    await harness.navigateByUrl('/clients/41');
    http.expectOne('http://localhost:8080/api/v1/clients/41').flush(client());
    harness.detectChanges();
    (clientRoot().querySelector('.detail-actions .primary') as HTMLButtonElement).click();
    harness.detectChanges();
    await fill('editPhone', '0611111111');
    component().editDraft = { phone: '0611111111', email: 'samira@example.test', address: 'Casablanca', profession: 'Artisane',
      birthDate: '1988-01-01', maritalStatus: 'MARIE', dependentsCount: 1, city: 'Casablanca', country: 'Maroc', employmentStatus: 'COMMERCANT' };
    clientRoot().querySelector('.edit-form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    harness.detectChanges();
    const update = http.expectOne({ method: 'PATCH', url: 'http://localhost:8080/api/v1/clients/41' });
    expect(update.request.headers.get('If-Match')).toBe('"AQIDBAUGBwg"');
    expect(update.request.body).toEqual({ phone: '0611111111', email: 'samira@example.test', address: 'Casablanca', profession: 'Artisane',
      birthDate: '1988-01-01', maritalStatus: 'MARIE', dependentsCount: 1, city: 'Casablanca', country: 'Maroc', employmentStatus: 'COMMERCANT' });
    update.flush({ code: 'STALE_CLIENT_VERSION', message: 'La fiche client a changé.' }, { status: 409, statusText: 'Conflict' });
    harness.detectChanges();
    expect(clientRoot().textContent).toContain('La fiche client a changé.');
    expect(clientRoot().textContent).toContain('Samira El Amrani');
  });

  it('blocks the clients route when UC-008 is removed', async () => {
    currentUser = { ...currentUser!, permissions: [] };
    await harness.navigateByUrl('/clients');
    expect(TestBed.inject(Router).url).toBe('/forbidden');
    http.expectNone('http://localhost:8080/api/v1/clients?page=0&size=20');
  });

  async function fill(name: string, value: string): Promise<void> {
    const input = clientRoot().querySelector(`[name="${name}"]`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    harness.fixture.detectChanges();
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }

  function component(): ClientPageComponent {
    return harness.fixture.debugElement.query(By.directive(ClientPageComponent)).componentInstance as ClientPageComponent;
  }

  function clientRoot(): HTMLElement {
    const element = harness.routeNativeElement?.querySelector('c360-client-page');
    if (!element) throw new Error('Client page is not rendered in the route outlet');
    return element as HTMLElement;
  }

  function page(content: ClientRecord[]): ClientPage {
    return { content, totalElements: content.length, totalPages: content.length ? 1 : 0, number: 0, size: 20 };
  }

  function client(): ClientRecord {
    return { id: 41, nationalId: 'CIN-123', firstName: 'Samira', lastName: 'El Amrani', birthDate: '1988-01-01',
      maritalStatus: 'MARIE', dependentsCount: 1, phone: '0600000000', email: 'samira@example.test', address: 'Casablanca',
      city: 'Casablanca', country: 'Maroc', employmentStatus: 'COMMERCANT', profession: 'Commerçante',
      createdAt: '2026-12-05T10:00:00Z', updatedAt: '2026-12-05T10:00:00Z', version: 'AQIDBAUGBwg' };
  }
});

