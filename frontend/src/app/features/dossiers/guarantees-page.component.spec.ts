import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { GuaranteeApiService } from '../../core/services/guarantee-api.service';
import { DossierApiService, DossierDetail } from '../../core/services/dossier-api.service';
import { GuaranteesPageComponent } from './guarantees-page.component';

describe('GuaranteesPageComponent', () => {
  let fixture: ComponentFixture<GuaranteesPageComponent>;
  let role: string;
  let guaranteeApi: jasmine.SpyObj<GuaranteeApiService>;
  let dossierApi: jasmine.SpyObj<DossierApiService>;
  const guarantee = {
    id: 12, applicationReference: 'APP-12', type: 'HYPOTHEQUE' as const, designation: 'Bien de test', status: 'PROPOSEE',
    estimatedValue: null, assessedOn: null, observations: null, securedAmount: null, registrationReference: null,
    registeredOn: null, required: false, constitutionConfirmed: false, documents: [], history: [], version: 'AQID',
  };

  beforeEach(async () => {
    role = 'conseiller';
    guaranteeApi = jasmine.createSpyObj<GuaranteeApiService>('GuaranteeApiService', ['list', 'propose', 'update', 'assess', 'require', 'confirm', 'upload', 'download']);
    guaranteeApi.list.and.returnValue(of([{ ...guarantee, documents: [], history: [] }]));
    guaranteeApi.require.and.returnValue(of(guarantee));
    dossierApi = jasmine.createSpyObj<DossierApiService>('DossierApiService', ['get']);
    dossierApi.get.and.returnValue(of({ status: 'SIGNE', decisions: [{ id: 77, type: 'VALIDATION', approvedAmount: '100000.00', decidedByUserId: 22, decidedAt: '2026-12-01T10:00:00Z' }] } as unknown as DossierDetail));
    const auth = { get user() { return { id: 22, role }; }, hasPermission: (code: string) => ['UC-073', 'UC-074', 'UC-075', 'UC-076', 'UC-077'].includes(code) };
    await TestBed.configureTestingModule({
      imports: [GuaranteesPageComponent],
      providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'APP-12' } } } },
        { provide: AuthService, useValue: auth }, { provide: GuaranteeApiService, useValue: guaranteeApi },
        { provide: DossierApiService, useValue: dossierApi }],
    }).compileComponents();
    fixture = TestBed.createComponent(GuaranteesPageComponent);
    fixture.detectChanges();
  });

  it('renders the guarantee returned by the API and exposes counselor proposal without assessment actions', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Bien de test');
    expect(text).toContain('Proposer une garantie');
    expect(fixture.nativeElement.querySelector('option[value="EVALUATION"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('option[value="CONSTITUTION"]')).toBeNull();
  });

  it('requires evaluation evidence before enabling assessment', () => {
    role = 'analyste';
    fixture.componentInstance.openOperation(fixture.componentInstance.guarantees[0], 'assessment');
    fixture.detectChanges();
    const assess = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('dialog button'))
      .find(button => button.textContent?.includes('Enregistrer l’évaluation')) as HTMLButtonElement;
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('justificatif d’évaluation');
    expect(assess?.disabled).toBeTrue();
  });

  it('shows documentary constitution controls only to a responsible with effective permission', () => {
    role = 'responsable';
    fixture.componentInstance.guarantees[0].required = true;
    fixture.componentInstance.openOperation(fixture.componentInstance.guarantees[0], 'constitution');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('dialog input[maxlength="150"]')).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Confirmer la constitution documentaire');
  });

  it('offers existing validation decisions by description instead of asking for a technical decision id', () => {
    role = 'analyste';
    fixture.componentInstance.guarantees[0].status = 'EVALUEE';
    fixture.componentInstance.dossierStatus = 'SIGNE';
    fixture.componentInstance.decisions = [{ id: 77, type: 'VALIDATION', approvedAmount: '100000.00', decidedByUserId: 22, decidedAt: '2026-12-01T10:00:00Z' }];
    expect(fixture.componentInstance.canRequire).toBeTrue();
    expect(fixture.componentInstance.canAttachExisting).toBeTrue();
    fixture.componentInstance.openOperation(fixture.componentInstance.guarantees[0], 'requirement');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Rattacher à une décision');
    const decisionSelect = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('dialog select'))
      .find(select => select.textContent?.includes('100000.00 MAD'));
    expect(decisionSelect).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('ID de la décision');

    fixture.componentInstance.requirements[12] = { decisionId: 77, amount: 25000 };
    fixture.componentInstance.require(fixture.componentInstance.guarantees[0]);
    expect(guaranteeApi.require).toHaveBeenCalledWith('APP-12', 12, 77, 25000);
  });

  it('does not offer an existing decision created by a different actor', () => {
    role = 'analyste';
    fixture.componentInstance.guarantees[0].status = 'EVALUEE';
    fixture.componentInstance.dossierStatus = 'ACCEPTE';
    fixture.componentInstance.decisions = [{ id: 77, type: 'VALIDATION', approvedAmount: '100000.00', decidedByUserId: 999, decidedAt: '2026-12-01T10:00:00Z' }];
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Rattacher à la décision sélectionnée');
  });
});
