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

  it('builds clean public clientSignatureUrl and workspaceClientSignatureUrl with returnUrl, and refreshes on external client signature event', () => {
    const fixture = TestBed.createComponent(DossierContractSignaturesComponent);
    fixture.componentRef.setInput('reference', 'D-2026-000003');
    fixture.componentRef.setInput('status', 'ACCEPTE');
    fixture.componentRef.setInput('returnUrl', '/dossiers?openDossier=D-2026-000003&tab=dossier-contract');
    const refreshSpy = spyOn(fixture.componentInstance.refreshRequested, 'emit');
    fixture.detectChanges();

    http.expectOne('http://localhost:8080/api/v1/dossiers/D-2026-000003/signatures').flush({
      contractDocumentId: 14, contractRevision: 1, contractSha256: 'b'.repeat(64), allSigned: false,
      signers: [{ signerType: 'CLIENT', signed: false, signedAt: null }, { signerType: 'CONSEILLER', signed: false, signedAt: null }, { signerType: 'RESPONSABLE', signed: false, signedAt: null }],
    });

    fixture.componentInstance.challenge = {
      challengeId: 'ch-1',
      deliveryMode: 'LOCAL_OUTBOX',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    };

    expect(fixture.componentInstance.clientSignatureUrl).not.toContain('returnUrl');
    expect(fixture.componentInstance.clientSignatureUrl).not.toContain('fromWorkspace');
    expect(fixture.componentInstance.workspaceClientSignatureUrl).toContain('fromWorkspace=1');
    expect(fixture.componentInstance.workspaceClientSignatureUrl).toContain('returnUrl=%2Fdossiers%3FopenDossier%3DD-2026-000003%26tab%3Ddossier-contract');

    window.dispatchEvent(new StorageEvent('storage', {
      key: 'credit360_signature_event',
      newValue: JSON.stringify({ type: 'CLIENT_SIGNATURE_CONFIRMED', reference: 'D-2026-000003', challengeId: 'ch-1', allSigned: false }),
    }));

    const refreshReq = http.expectOne('http://localhost:8080/api/v1/dossiers/D-2026-000003/signatures');
    refreshReq.flush({
      contractDocumentId: 14, contractRevision: 1, contractSha256: 'b'.repeat(64), allSigned: false,
      signers: [{ signerType: 'CLIENT', signed: true, signedAt: '2026-12-29T10:00:00Z' }, { signerType: 'CONSEILLER', signed: false, signedAt: null }, { signerType: 'RESPONSABLE', signed: false, signedAt: null }],
    });
    expect(refreshSpy).toHaveBeenCalled();
    expect(fixture.componentInstance.signatureStatus?.signers[0].signed).toBeTrue();
    fixture.destroy();
  });
});
