import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../core/auth/auth.service';
import { API_BASE_URL } from '../../app.config';
import { DossierContractSignaturesComponent } from './dossier-contract-signatures.component';

describe('DossierContractSignaturesComponent', () => {
  let http: HttpTestingController;
  let auth: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['hasPermission']);
    auth.hasPermission.and.callFake(permission => ['UC-013', 'UC-034', 'UC-035', 'UC-036'].includes(permission));
    Object.defineProperty(auth, 'user', { configurable: true, value: { role: 'conseiller' } });
    await TestBed.configureTestingModule({
      imports: [DossierContractSignaturesComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:8080/api/v1' },
        { provide: AuthService, useValue: auth }],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks for confirmation before creating another contract revision', () => {
    const fixture = TestBed.createComponent(DossierContractSignaturesComponent);
    fixture.componentRef.setInput('reference', 'APP-REVISION');
    fixture.componentRef.setInput('status', 'ACCEPTE');
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/v1/dossiers/APP-REVISION/signatures').flush({
      contractDocumentId: 14, contractRevision: 1, contractSha256: 'b'.repeat(64), allSigned: false,
      signers: [{ signerType: 'CLIENT', signed: false, signedAt: null }, { signerType: 'CONSEILLER', signed: false, signedAt: null }, { signerType: 'RESPONSABLE', signed: false, signedAt: null }],
    });
    fixture.detectChanges();
    fixture.componentInstance.generateContract();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('c360-confirm-dialog')).not.toBeNull();
    fixture.nativeElement.querySelector('c360-confirm-dialog button:not(.confirm)').click();
    http.expectNone({ method: 'POST', url: 'http://localhost:8080/api/v1/dossiers/APP-REVISION/contrat' });
    fixture.destroy();
  });
});
