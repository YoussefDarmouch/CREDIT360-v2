import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { AnalysisApiService } from '../../core/services/analysis-api.service';
import { CreditLifecycleApiService } from '../../core/services/credit-lifecycle-api.service';
import { DossierApiService, DossierDetail } from '../../core/services/dossier-api.service';
import { GuaranteeApiService, GuaranteeRecord } from '../../core/services/guarantee-api.service';
import { AnalysisWorkspaceComponent } from './analysis-workspace.component';

describe('AnalysisWorkspaceComponent guarantee decision flow', () => {
  let fixture: ComponentFixture<AnalysisWorkspaceComponent>;
  let analysisApi: jasmine.SpyObj<AnalysisApiService>;
  const detail = {
    id: 41, reference: 'APP-41', status: 'EN_ATTENTE_DECISION', assignedAnalystUserId: 9,
    client: { id: 3, firstName: 'Test', lastName: 'Client', nationalId: 'TEST' },
    productCode: 'DEMO_AUTO', productLabel: 'Auto', productFamily: 'AUTO', requestedAmount: '100000.00',
    durationMonths: 36, monthlyIncome: '10000.00', monthlyCharges: '500.00', annualRate: '5.5',
    minAmount: '1000.00', maxAmount: '500000.00', minDurationMonths: 1, maxDurationMonths: 60,
    productVersion: 1, createdAt: '', updatedAt: '', version: 'AQID', complete: true,
    missingRequiredRequirementIds: [], requirements: [],
    analyses: [{ id: 8, revisionNumber: 1, debtRatio: '30', estimatedMonthlyPayment: '3000', repaymentCapacity: '5000', eligible: true, observations: null, completed: true, analyzedAt: '2026-12-01T10:00:00Z' }],
    complements: [], decisions: [], statusHistory: [],
  } as DossierDetail;
  const guarantee = {
    id: 12, applicationReference: 'APP-41', type: 'HYPOTHEQUE', designation: 'Bien évalué', status: 'EVALUEE',
    estimatedValue: '250000.00', assessedOn: '2026-12-01', observations: 'Evaluation', securedAmount: null,
    registrationReference: null, registeredOn: null, required: false, constitutionConfirmed: false,
    documents: [], history: [], version: 'AQID',
  } as GuaranteeRecord;

  beforeEach(async () => {
    const permissions = ['UC-013', 'UC-023', 'UC-024', 'UC-028', 'UC-029', 'UC-075', 'UC-077'];
    const auth = { user: { id: 9, role: 'analyste' }, hasPermission: (permission: string) => permissions.includes(permission) };
    analysisApi = jasmine.createSpyObj<AnalysisApiService>('AnalysisApiService', ['dashboard', 'queue', 'mine', 'get', 'take', 'release', 'analyze', 'complete', 'requestComplement', 'closeComplement', 'authorization', 'decide', 'escalate']);
    analysisApi.get.and.returnValue(of(detail));
    analysisApi.authorization.and.returnValue(of({ authorized: true, currentRole: 'ANALYSTE', requiredRole: null, minimumAmount: '0', maximumAmount: '500000', reason: 'Habilitation suffisante pour le montant demandé.' }));
    analysisApi.decide.and.returnValue(of({ ...detail, status: 'ACCEPTE' }));
    const dossierApi = jasmine.createSpyObj<DossierApiService>('DossierApiService', ['download']);
    const guaranteeApi = jasmine.createSpyObj<GuaranteeApiService>('GuaranteeApiService', ['list']);
    guaranteeApi.list.and.returnValue(of([guarantee]));
    const lifecycleApi = jasmine.createSpyObj<CreditLifecycleApiService>('CreditLifecycleApiService', ['signatures', 'contract', 'downloadContract', 'issueOtp', 'confirmStaff', 'confirmClient', 'putInPlace']);
    await TestBed.configureTestingModule({
      imports: [AnalysisWorkspaceComponent],
      providers: [provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'APP-41' }, queryParamMap: { get: () => null }, data: { view: 'detail' } } } },
        { provide: AuthService, useValue: auth }, { provide: AnalysisApiService, useValue: analysisApi },
        { provide: DossierApiService, useValue: dossierApi }, { provide: GuaranteeApiService, useValue: guaranteeApi },
        { provide: CreditLifecycleApiService, useValue: lifecycleApi }],
    }).compileComponents();
    fixture = TestBed.createComponent(AnalysisWorkspaceComponent);
    fixture.detectChanges();
  });

  it('links to guarantees and lets the analyst require an evaluated guarantee within the decision request', () => {
    const decisionsTab = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('c360-dossier-detail-sections button[role="tab"]')).find(button => button.textContent?.includes('Décisions')) as HTMLButtonElement;
    decisionsTab.click();
    fixture.detectChanges();
    const openDecision = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find(button => button.textContent?.includes('Préparer la validation')) as HTMLButtonElement;
    openDecision.click();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Garanties');
    expect(text).toContain('Garanties exigées par cette décision');
    expect(text).toContain('Bien évalué');
    expect(text).not.toContain('Rôle requis');

    const checkbox = fixture.nativeElement.querySelector('dialog .guarantee-choice input[type="checkbox"]') as HTMLInputElement;
    checkbox.click();
    checkbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    fixture.componentInstance.guaranteeAmounts[12] = 25000;
    fixture.detectChanges();
    fixture.componentInstance.decide('valider');

    expect(analysisApi.decide).toHaveBeenCalledWith('APP-41', 'AQID', 'valider', jasmine.objectContaining({
      approvedAmount: 100000,
      requiredGuarantees: [{ guaranteeId: 12, securedAmount: 25000 }],
    }));
  });

  it('releases an in-progress dossier back to the queue with UC-022 confirmation', () => {
    const analysisApi = TestBed.inject(AnalysisApiService) as jasmine.SpyObj<AnalysisApiService>;
    analysisApi.release = jasmine.createSpy('release').and.returnValue(of({
      id: 41, reference: 'APP-41', status: 'EN_ANALYSE', client: { id: 7, firstName: 'Nora', lastName: 'Test', nationalId: 'CIN41' },
      productCode: 'DEMO_AUTO', productLabel: 'Automobile démo', productFamily: 'AUTO', requestedAmount: 100000, durationMonths: 48,
      monthlyIncome: 12000, monthlyCharges: 1000, annualRate: 5, minAmount: 10000, maxAmount: 500000, minDurationMonths: 12, maxDurationMonths: 84,
      productVersion: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', version: 'v2', complete: true,
      missingRequiredRequirementIds: [], requirements: [], analyses: [], complements: [], decisions: [], statusHistory: [],
    } as any));

    const fixture = TestBed.createComponent(AnalysisWorkspaceComponent);
    fixture.detectChanges();
    fixture.componentInstance.detail = {
      ...fixture.componentInstance.detail!,
      status: 'EN_COURS',
    };
    fixture.componentInstance.confirmRelease();
    expect(analysisApi.release).toHaveBeenCalledWith('APP-41', 'AQID');
    expect(fixture.componentInstance.success).toContain('libéré');
  });

  it('separates sufficient financial authorization from ineligible analysis in the decision panel', () => {
    const fixture = TestBed.createComponent(AnalysisWorkspaceComponent);
    fixture.detectChanges();
    const ws = fixture.componentInstance;
    ws.detail = {
      ...ws.detail!,
      status: 'EN_ATTENTE_DECISION',
      requestedAmount: 100000,
      analyses: [{
        id: 1, revisionNumber: 1, debtRatio: '55.00', estimatedMonthlyPayment: '3000.00',
        repaymentCapacity: '2000.00', eligible: false, observations: null, completed: true, analyzedAt: '2026-01-01T00:00:00Z',
      }],
    };
    ws.authorization = {
      authorized: false, currentRole: 'ANALYSTE', requiredRole: null,
      minimumAmount: 0, maximumAmount: 500000, reason: "Le dossier n'est pas prêt pour une décision.",
    };
    ws.activeDetailSection = 'dossier-decisions';
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Habilitation suffisante');
    expect(text).toContain('Dossier non éligible');
    expect(text).toContain('non-éligibilité du dossier');
    expect(text).not.toContain('Préparer la validation');
  });
});
